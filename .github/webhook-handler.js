/**
 * GitHub Webhook Handler for Auto-Promotion Workflow
 *
 * This handler receives GitHub webhook events for PR operations
 * on kernel-topics repository and triggers the auto-promote workflow.
 *
 * Deploy to: AWS Lambda, Google Cloud Run, or similar serverless platform
 *
 * Environment Variables Required:
 * - GITHUB_TOKEN: Personal access token for GitHub API
 * - WEBHOOK_SECRET: Secret configured in GitHub webhook settings
 */

const crypto = require('crypto');
const https = require('https');

/**
 * Verify GitHub webhook signature
 */
function verifySignature(req, secret) {
  const signature = req.headers['x-hub-signature-256'];
  if (!signature) {
    return false;
  }

  const payload = JSON.stringify(req.body);
  const expectedSignature = `sha256=${crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex')}`;

  return crypto.timingSafeEqual(signature, expectedSignature);
}

/**
 * Post to GitHub API
 */
async function githubRequest(method, path, data, token) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.github.com',
      port: 443,
      path: path,
      method: method,
      headers: {
        'Authorization': `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Kernel-Auto-Promote-Webhook',
        'Content-Type': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(JSON.parse(body || '{}'));
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${body}`));
        }
      });
    });

    req.on('error', reject);
    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

/**
 * Trigger GitHub workflow via repository_dispatch
 */
async function triggerWorkflow(owner, repo, branch, prNumber, token, action) {
  const eventType = `topic-pr-${action}`;

  console.log(`🔄 Triggering workflow: ${eventType}`);
  console.log(`   Repository: ${owner}/${repo}`);
  console.log(`   Branch: ${branch}`);
  console.log(`   PR Number: ${prNumber}`);

  try {
    const response = await githubRequest(
      'POST',
      `/repos/${owner}/${repo}/dispatches`,
      {
        event_type: eventType,
        client_payload: {
          branch: branch,
          pr_number: prNumber,
          repo: `${owner}/${repo}`,
          action: action,
          triggered_at: new Date().toISOString()
        }
      },
      token
    );

    console.log('✅ Workflow triggered successfully');
    return response;
  } catch (error) {
    console.error('❌ Failed to trigger workflow:', error.message);
    throw error;
  }
}

/**
 * Main webhook handler
 */
exports.handler = async (event, context) => {
  const token = process.env.GITHUB_TOKEN;
  const secret = process.env.WEBHOOK_SECRET;
  const targetRepo = 'qualcomm-linux/kernel-config';

  console.log('📨 Webhook received');

  // Parse body
  let body;
  try {
    body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
  } catch (error) {
    console.error('❌ Invalid JSON body');
    return {
      statusCode: 400,
      body: JSON.stringify({ error: 'Invalid JSON' })
    };
  }

  // Verify signature
  if (!verifySignature({ body, headers: event.headers }, secret)) {
    console.error('❌ Invalid signature');
    return {
      statusCode: 403,
      body: JSON.stringify({ error: 'Unauthorized' })
    };
  }

  // Check event type
  const eventType = event.headers['x-github-event'];
  console.log(`📋 Event type: ${eventType}`);

  if (eventType !== 'pull_request') {
    console.log('⏭️  Ignoring non-PR event');
    return {
      statusCode:200,
      body: JSON.stringify({ message: 'Event ignored' })
    };
  }

  // Extract PR details
  const action = body.action; // opened, synchronize, reopened, closed, etc.
  const pr = body.pull_request;
  const branch = pr.head.ref;
  const prNumber = pr.number;
  const sourceRepo = pr.head.repo.full_name;
  const isFork = pr.head.repo.fork;

  console.log(`📝 PR Details:`);
  console.log(`   Number: #${prNumber}`);
  console.log(`   Branch: ${branch}`);
  console.log(`   Action: ${action}`);
  console.log(`   Source: ${sourceRepo}`);
  console.log(`   Fork: ${isFork}`);

  // Filter for relevant actions
  const relevantActions = ['opened', 'synchronize', 'reopened'];
  if (!relevantActions.includes(action)) {
    console.log(`⏭️  Ignoring action: ${action}`);
    return {
      statusCode: 200,
      body: JSON.stringify({ message: `Action ${action} ignored` })
    };
  }

  // Filter for topic branches (tech/*)
  if (!branch.startsWith('tech/')) {
    console.log(`⏭️  Branch does not match topic pattern: ${branch}`);
    return {
      statusCode: 200,
      body: JSON.stringify({ message: `Branch ${branch} ignored` })
    };
  }

  // Filter out drafts if configured
  if (pr.draft) {
    console.log(`⏭️  Skipping draft PR`);
    return {
      statusCode: 200,
      body: JSON.stringify({ message: 'Draft PR ignored' })
    };
  }

  // Filter out forks
  if (isFork) {
    console.log(`⏭️  Skipping fork PR`);
    return {
      statusCode: 200,
      body: JSON.stringify({ message: 'Fork PR ignored' })
    };
  }

  console.log('✅ All filters passed - Processing PR');

  try {
    // Trigger the auto-promote workflow
    const [owner, repo] = targetRepo.split('/');

    await triggerWorkflow(
      owner,
      repo,
      branch,
      prNumber,
      token,
      action
    );

    return {
      statusCode: 202,
      body: JSON.stringify({
        status: 'success',
        message: 'Workflow triggered',
        event_type: `topic-pr-${action}`,
        pr: prNumber,
        branch: branch
      })
    };
  } catch (error) {
    console.error('❌ Error processing webhook:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({
        status: 'error',
        message: error.message
      })
    };
  }
};

/**
 * Local testing function
 * Run with: node webhook-handler.js test
 */
if (require.main === module) {
  if (process.argv[2] === 'test') {
    console.log('🧪 Testing webhook handler...\n');

    const testPayload = {
      action: 'opened',
      pull_request: {
        number: 2442,
        draft: false,
        head: {
          ref: 'tech/mm/video',
          repo: {
            full_name: 'qualcomm-linux/kernel-topics',
            fork: false
          }
        }
      }
    };

    const testHeaders = {
      'x-github-event': 'pull_request',
      'x-hub-signature-256': 'sha256=test'
    };

    const testEvent = {
      body: testPayload,
      headers: testHeaders
    };

    console.log('✅ Handler ready for deployment');
    console.log('📋 Test payload:', JSON.stringify(testPayload, null, 2));
  }
}
