# GitHub Repository Setup Guide

## Initial Repository Setup

### 1. Create Repository on GitHub

```bash
# Initialize git repository locally
git init

# Add all files
git add .

# Initial commit
git commit -m "feat: initial project setup with microservices architecture"

# Add remote repository
git remote add origin https://github.com/YOUR_USERNAME/microservices-system.git

# Push to GitHub
git branch -M main
git push -u origin main
```

### 2. Configure Repository Settings

#### Branch Protection Rules (Settings → Branches)

txt```
Branch name pattern: main

Protect matching branches:
☑ Require a pull request before merging
  ☑ Require approvals (1)
  ☑ Dismiss stale pull request approvals when new commits are pushed
☑ Require status checks to pass before merging
  ☑ Require branches to be up to date before merging
  Required checks:
    - Code Linting
    - Unit & Integration Tests
    - Build Services
☑ Require conversation resolution before merging
☑ Include administrators
txt```

#### GitHub Secrets (Settings → Secrets and variables → Actions)

Add the following secrets:

txt```
DOCKER_USERNAME          # Your Docker Hub username
DOCKER_PASSWORD          # Your Docker Hub password or token
KUBE_CONFIG_DEV         # Kubernetes config for development
KUBE_CONFIG_PROD        # Kubernetes config for production
JWT_SECRET              # JWT secret for authentication
REDIS_PASSWORD          # Redis password
DATABASE_URL            # Production database URL
SLACK_WEBHOOK           # Slack webhook for notifications (optional)
CODECOV_TOKEN           # Codecov token for coverage reports
txt```

### 3. Enable GitHub Features

#### Enable Issues (Settings → Features)

txt```
☑ Issues
☑ Preserve this repository
☑ Discussions
txt```

#### Issue Templates

Create `.github/ISSUE_TEMPLATE/bug_report.md`:

```markdown
---
name: Bug Report
about: Create a report to help us improve
title: '[BUG] '
labels: bug
assignees: ''
---

**Describe the bug**
A clear and concise description of what the bug is.

**To Reproduce**
Steps to reproduce the behavior:
1. Go to '...'
2. Click on '....'
3. Scroll down to '....'
4. See error

**Expected behavior**
A clear and concise description of what you expected to happen.

**Environment:**
 - Service: [e.g., orders-service]
 - Node version: [e.g., 20.10.0]
 - OS: [e.g., Ubuntu 22.04]

**Additional context**
Add any other context about the problem here.
```

Create `.github/ISSUE_TEMPLATE/feature_request.md`:

```markdown
---
name: Feature Request
about: Suggest an idea for this project
title: '[FEATURE] '
labels: enhancement
assignees: ''
---

**Is your feature request related to a problem?**
A clear and concise description of what the problem is.

**Describe the solution you'd like**
A clear and concise description of what you want to happen.

**Describe alternatives you've considered**
A clear and concise description of any alternative solutions.

**Additional context**
Add any other context or screenshots about the feature request here.
```

### 4. Pull Request Template

Create `.github/pull_request_template.md`:

```markdown
## Description
Brief description of changes made in this PR.

## Type of Change
- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] Documentation update
- [ ] Code refactoring
- [ ] Performance improvement

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing completed
- [ ] All tests passing locally

## Code Quality Checklist
- [ ] Multi-line comments used (no single-line //)
- [ ] Enums used instead of string literals
- [ ] All functions have proper type definitions
- [ ] No `any` types used
- [ ] No `console.log` statements (using logger instead)
- [ ] Error handling implemented
- [ ] Code follows project style guidelines

## Database Changes
- [ ] Database migrations added
- [ ] Cache invalidation handled
- [ ] Indexes created where needed
- [ ] No N+1 queries

## Documentation
- [ ] README updated (if needed)
- [ ] API documentation updated
- [ ] Code comments added for complex logic

## Related Issues
Closes #(issue number)

## Screenshots (if applicable)
Add screenshots to help explain your changes.

## Additional Notes
Any additional information that reviewers should know.
```

---

## GitHub Actions Setup

### Required Secrets Setup

```bash
# Docker Hub
DOCKER_USERNAME=your-docker-username
DOCKER_PASSWORD=your-docker-token

# Kubernetes (Base64 encoded kubeconfig)
KUBE_CONFIG_DEV=$(cat ~/.kube/config-dev | base64)
KUBE_CONFIG_PROD=$(cat ~/.kube/config-prod | base64)

# Application Secrets
JWT_SECRET=your-super-secret-jwt-key-256-bits
REDIS_PASSWORD=your-redis-password
DATABASE_URL=postgresql://user:pass@host:5432/db

# Optional
SLACK_WEBHOOK=https://hooks.slack.com/services/YOUR/WEBHOOK/URL
CODECOV_TOKEN=your-codecov-token
```

### Adding Secrets via GitHub CLI

```bash
# Install GitHub CLI
# See: https://cli.github.com/

# Login
gh auth login

# Add secrets
gh secret set DOCKER_USERNAME
gh secret set DOCKER_PASSWORD
gh secret set JWT_SECRET
gh secret set REDIS_PASSWORD
gh secret set DATABASE_URL
```

---

## Team Collaboration Setup

### 1. Create Teams (Settings → Collaborators and teams)

```
Team: Core Developers
Permissions: Admin
Members: [Add team members]

Team: Contributors
Permissions: Write
Members: [Add contributors]

Team: Reviewers
Permissions: Triage
Members: [Add reviewers]
```

### 2. Code Owners (Create `.github/CODEOWNERS`)

```
# Global owners
* @core-team

# Service-specific owners
/services/orders-service/ @orders-team
/services/payments-service/ @payments-team
/services/auth-service/ @auth-team

# Documentation
/docs/ @doc-team
*.md @doc-team

# CI/CD
/.github/ @devops-team
/k8s/ @devops-team
```

---

## Development Workflow

### 1. Fork Repository (For External Contributors)

```bash
# Click "Fork" on GitHub

# Clone your fork
git clone https://github.com/YOUR_USERNAME/microservices-system.git
cd microservices-system

# Add upstream remote
git remote add upstream https://github.com/ORIGINAL_OWNER/microservices-system.git
```

### 2. Create Feature Branch

```bash
# Update main branch
git checkout main
git pull upstream main

# Create feature branch
git checkout -b feature/add-payment-gateway

# Make changes...

# Commit with conventional commit message
git commit -m "feat(payments): add Stripe payment gateway integration"

# Push to your fork
git push origin feature/add-payment-gateway
```

### 3. Create Pull Request

1. Go to GitHub repository
2. Click "New Pull Request"
3. Select your branch
4. Fill in PR template
5. Request reviewers
6. Wait for CI/CD checks to pass
7. Address review comments
8. Merge when approved

---

## Continuous Integration Flow

```
┌─────────────────────────────────────────────────────┐
│              Pull Request Created                   │
└─────────────────┬───────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│          PR Title & Format Check                    │
│  - Conventional commits format                      │
│  - Issue references                                 │
└─────────────────┬───────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│            Code Quality Checks                      │
│  - Linting (ESLint)                                │
│  - Formatting (Prettier)                           │
│  - No console.log                                  │
│  - No single-line comments                         │
│  - No 'any' types                                  │
└─────────────────┬───────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│               Run Tests                             │
│  - Unit tests                                      │
│  - Integration tests                               │
│  - Coverage report                                 │
└─────────────────┬───────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│            Security Scan                            │
│  - Dependency vulnerabilities                      │
│  - Code vulnerabilities                            │
└─────────────────┬───────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│              Build Services                         │
│  - TypeScript compilation                          │
│  - Docker images                                   │
└─────────────────┬───────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│           Manual Code Review                        │
│  - At least 1 approval required                    │
│  - All conversations resolved                      │
└─────────────────┬───────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│              Merge to Main                          │
└─────────────────┬───────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│         Deploy to Production                        │
│  - Build Docker images                             │
│  - Push to registry                                │
│  - Deploy to Kubernetes                            │
│  - Run smoke tests                                 │
│  - Send notifications                              │
└─────────────────────────────────────────────────────┘
```

---

## Monitoring & Notifications

### Slack Integration

```bash
# Add Slack webhook URL to GitHub secrets
gh secret set SLACK_WEBHOOK

# Notifications will be sent for:
- Deployment success/failure
- Critical test failures
- Security vulnerabilities
```

### Status Badges

Add to `README.md`:

```markdown
![CI/CD](https://github.com/YOUR_USERNAME/microservices-system/workflows/CI%2FCD%20Pipeline/badge.svg)
![Tests](https://github.com/YOUR_USERNAME/microservices-system/workflows/Tests/badge.svg)
![Coverage](https://codecov.io/gh/YOUR_USERNAME/microservices-system/branch/main/graph/badge.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)
```

---

## Best Practices

1. **Always create feature branches** - Never commit directly to main
2. **Write descriptive commit messages** - Follow conventional commits
3. **Add tests for new features** - Maintain >80% coverage
4. **Update documentation** - Keep docs in sync with code
5. **Review your own PR first** - Check for issues before requesting review
6. **Respond to reviews promptly** - Address feedback quickly
7. **Keep PRs small** - Easier to review and merge
8. **Rebase, don't merge** - Keep history clean

---

## Troubleshooting

### CI/CD Failures

```bash
# View workflow logs
gh run list
gh run view <run-id>

# Re-run failed jobs
gh run rerun <run-id>
```

### Permission Issues

```bash
# Check repository permissions
gh repo view --web

# Check team membership
gh api /orgs/YOUR_ORG/teams
```

---

## Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Conventional Commits](https://www.conventionalcommits.org/)
- [GitHub Flow](https://guides.github.com/introduction/flow/)
- [Writing Good Commit Messages](https://chris.beams.io/posts/git-commit/)

---

**You're all set!** Start collaborating and building amazing features.
