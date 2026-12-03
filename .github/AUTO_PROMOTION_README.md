# Auto-Promotion Workflow Setup Guide

## 📋 Overview

This automation workflow automatically:
1. ✅ Detects new/updated PRs on kernel-topics `tech/*` branches
2. ✅ Creates git tags automatically
3. ✅ Promotes to `qcom-next.yaml` in kernel-config
4. ✅ Merges with baseline + 49 topics
5. ✅ Builds Yocto kernel images
6. ✅ Runs hardware tests (LAVA)
7. ✅ Reports results back to your PR

## 🚀 Quick Start

### For Users: Nothing to do!
When you create/update a PR on a `tech/*` branch, the workflow automatically:
- Creates a promotion tag
- Runs all validations
- Posts results as a comment on your PR

### For Maintainers: Setup Instructions

---

## 🔧 Setup Instructions

### Option 1: Webhook (Real-time, Recommended)

#### 1a. Deploy Webhook Handler

Deploy the handler to a serverless platform:

**AWS Lambda:**
```bash
# Install dependencies
npm install crypto

# Create Lambda function
# Upload webhook-handler.js and node_modules/

# Configure environment variables:
# - GITHUB_TOKEN: PAT with repo access
# - WEBHOOK_SECRET: Random secret (min 32 chars)
```

**Google Cloud Run:**
```bash
# Create Node.js Cloud Run function
gcloud functions deploy auto-promote-webhook \
  --runtime nodejs20 \
  --trigger-http \
  --allow-unauthenticated \
  --entry-point handler

# Set environment variables:
# - GITHUB_TOKEN
# - WEBHOOK_SECRET
```

#### 1b. Configure GitHub Webhook

1. Go to: `https://github.com/qualcomm-linux/kernel-topics/settings/hooks`
2. Click: **Add webhook**
3. Configure:
   ```
   Payload URL: https://your-webhook-endpoint/auto-promote-webhook
   Content type: application/json
   Secret: (use same WEBHOOK_SECRET as above)
   Events: Pull requests
   Active: ✓ Checked
   ```
4. Click: **Add webhook**

---

### Option 2: Polling (No webhook required)

No external infrastructure needed. The workflow polls GitHub every 30 minutes.

#### Setup Polling Workflow

The workflow is already configured to support polling. Just enable it:

1. Go to: `https://github.com/qualcomm-linux/kernel-topics/actions`
2. Find: "Auto-Promote Topic PR"
3. Click: **Enable workflow**

This workflow runs automatically via `repository_dispatch` events.

---

## 📊 Workflow Diagram

```
Your PR on tech/mm/video
        ↓
[Webhook or polling detects PR]
        ↓
auto-promote-topic.yml starts
├─ Detect topic branch (tech/*)
├─ Create git tag (auto)
├─ Trigger qcom-next promotion
├─ Build Yocto images
├─ Run hardware tests
└─ Post results to PR
        ↓
✅ Results posted as PR comment
```

---

## 🔐 Security

### Required Permissions

Create a GitHub PAT (Personal Access Token) with:
- `repo:status` - Commit status
- `repo:write` - Push tags
- `workflow` - Trigger workflows
- `contents:read` - Read repository

### Setup Secrets

In kernel-topics repository:

1. Go to: **Settings → Secrets and variables → Actions**
2. Create new secret: `PAT`
   - Value: Your GitHub PAT from above
3. Create new secret: `SPAT` (optional backup)
4. Create new secret: `WEBHOOK_SECRET`
   - Value: Random string (min 32 chars)
   - Example: `5t4R!@#$%^&*()_+ABCDEFGHIJKLMNOPabcdefgh`

---

## 📋 Configuration

### Edit Configuration File

File: `.github/auto-promotion-config.yaml`

#### Enable/Disable Auto-Promotion

```yaml
auto_promotion:
  enabled: true  # Set to false to disable
```

#### Add/Remove Topic Branches

```yaml
branches:
  tech/mm/video:
    auto_promote: true  # or false to skip

  tech/my/new/topic:
    auto_promote: true
    validation:
      yocto_build: required
      lava_tests: required
```

#### Adjust Validation Requirements

```yaml
validation:
  yocto_build: required      # or optional
  lava_tests: required       # or optional
  min_pass_rate: 90          # 0-100%
```

#### Configure Notifications

```yaml
notifications:
  enabled: true
  channels:
    - type: github_pr_comment
      enabled: true
    - type: slack
      enabled: true
      webhook: ${{ secrets.SLACK_WEBHOOK }}
```

---

## 🎯 For Your PR #2442 (tech/mm/video)

### Without Automation (Old Way)
```
Day 1:   Create PR #2442
Day 2:   Manually create git tag
Day 3:   Manually run promotion workflow
Day 4:   Wait 90 minutes for tests
Day 5:   Get results
Day 6:   Merge
─────────────────────
Total:   6 days
```

### With Automation (New Way)
```
Day 1:   Create PR #2442
         ↓ [AUTO]
Minute 1: Tag created automatically
         ↓ [AUTO]
Minute 5: Promotion PR created in kernel-config
         ↓ [AUTO]
Minute 10: Validation workflow starts
         ↓ [AUTO]
Minute 100: Results posted to PR
           "✅ All tests passed!"
─────────────────────
Total:   ~2 hours
```

---

## 📌 Workflow Behavior

### On PR Created (`opened`)
1. Detects branch name
2. Checks if matches `tech/*` pattern
3. Creates promotion tag
4. Triggers validation

### On PR Updated (`synchronize`)
1. Detects new commits
2. Creates new tag with current date
3. Triggers re-validation
4. Posts update to PR

### On PR Reopened (`reopened`)
1. Same as `opened`
2. Creates new tag
3. Triggers full validation

### Not Triggered
- Draft PRs (marked as draft)
- Fork PRs (from forks)
- Non-tech branches (not matching `tech/*`)
- Closed PRs

---

## 📊 Expected Workflow Duration

| Step | Time | Notes |
|------|------|-------|
| Tag creation | 1-2 min | Automatic |
| PR creation | 1-2 min | Automatic |
| Validation | 15-30 min | Automerge checks |
| Yocto build | 45-60 min | Parallel builds |
| Tests | 20-40 min | Hardware tests |
| **Total** | **90-120 min** | ~2 hours |

---

## ✅ Success Indicators

Your PR will show a comment like:

```
🚀 Auto-Promotion Status

Branch: tech/mm/video
Tag: tech/mm/video-7.4-rc4-20261203
Commit: 5f8c3a2b

✅ Tag Created
✅ Promoted to qcom-next
✅ Validation started
  - Yocto build: Running
  - Hardware tests: Queued

Links:
- View promotion PR (kernel-config)
- View workflow logs
- Build artifacts (S3)
```

After ~90 minutes:

```
Final Status: ✅ ALL PASSED

- ✅ Kernel built successfully
- ✅ Multimedia tests: 15/15 passed
- ✅ Proprietary tests: 15/15 passed
- ✅ No merge conflicts

Ready for integration!
```

---

## ❌ Troubleshooting

### Workflow didn't trigger

**Check:**
1. Is branch name matching `tech/*` pattern?
2. Is PR marked as draft? (Drafts are skipped)
3. Is workflow enabled? (Actions tab)
4. Check workflow run history

**Fix:**
```bash
# Manually trigger if needed
gh workflow run auto-promote-topic.yml \
  -f branch=tech/mm/video \
  -f pr_number=2442 \
  -f repo=qualcomm-linux/kernel-topics
```

### Webhook not working

**Check:**
1. Is webhook deployed?
2. Is endpoint URL correct?
3. Is secret configured?
4. Check webhook delivery logs: Settings → Webhooks → Recent Deliveries

**Test:**
```bash
# Test webhook handler locally
node .github/webhook-handler.js test
```

### Build failed

**Check:**
1. See kernel-config PR for validation logs
2. See pre-merge-yocto workflow for build errors
3. Check if conflicts with other topics

**Fix:**
1. Resolve conflicts in your branch
2. Push update (auto-retrigger)
3. Or manually re-run promotion

### Tests failed

**Check:**
1. See LAVA test reports in pre-merge-yocto PR comment
2. See which specific tests failed
3. See test artifacts on S3

**Fix:**
1. Address test failures
2. Push new commit
3. Auto-retrigger with new tag

---

## 📝 Workflow Files

```
.github/
├── workflows/
│   └── auto-promote-topic.yml          # Main workflow
├── auto-promotion-config.yaml          # Configuration
├── webhook-handler.js                  # Webhook handler (optional)
└── AUTO_PROMOTION_README.md           # This file
```

---

## 🔄 Manual Trigger (Fallback)

If automation isn't working, manually trigger:

**Option 1: GitHub UI**
1. Go to: **Actions** tab
2. Select: **Auto-Promote Topic PR**
3. Click: **Run workflow**
4. Fill in:
   - Branch: `tech/mm/video`
   - PR Number: `2442`
   - Source Repo: `qualcomm-linux/kernel-topics`
5. Click: **Run workflow**

**Option 2: GitHub CLI**
```bash
gh workflow run auto-promote-topic.yml \
  --repo qualcomm-linux/kernel-topics \
  -f branch=tech/mm/video \
  -f pr_number=2442 \
  -f repo=qualcomm-linux/kernel-topics
```

---

## 📞 Support

For issues or questions:

1. Check workflow logs: **Actions** tab → workflow run
2. Check PR comments for status updates
3. Contact kernel team
4. Check GitHub webhook delivery logs

---

## ✨ Benefits

| Aspect | Manual | Automated |
|--------|--------|-----------|
| Manual steps | 3-4 | 0 |
| Time to validation | Days | Hours |
| Human error | High | Low |
| Consistency | Variable | Guaranteed |
| Developer experience | Tedious | Seamless |

---

## 📚 Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [GitHub Webhooks](https://docs.github.com/en/developers/webhooks-and-events/webhooks)
- [Kernel Config Repository](https://github.com/qualcomm-linux/kernel-config)
- [Kernel Topics Repository](https://github.com/qualcomm-linux/kernel-topics)

---

**Last Updated:** 2026-12-03
**Workflow Version:** 1.0.0
