# CLAUDE.md

## Project Overview

This is a Node.js web scraper that runs on AWS Lambda. It fetches US visa bulletin data from the State Department website (travel.state.gov), stores bulletins in DynamoDB, and sends email notifications when a target bulletin becomes available. Infrastructure is defined in a SAM/CloudFormation template.

## Architecture

Single-file Lambda function (`index.js`) deployed via AWS SAM. A CloudFormation template (`template.yaml`) provisions all AWS resources.

### Core Flow
1. Lambda is triggered on a schedule (default: once per day) or via HTTP GET
2. `getBulletins()` fetches HTML from travel.state.gov
3. Cheerio parses `.current` elements for bulletin text and links
4. `save()` persists bulletins to DynamoDB via AWS SDK v3
5. `getAll()` retrieves all stored bulletins
6. If a target bulletin is found (via `lodash _.find()`), `send()` emails a notification through Gmail SMTP

### Key Functions (all in `index.js`)
- `exports.handler` — Lambda entry point
- `getBulletins()` — HTTP GET to State Department, returns raw HTML
- `save(list)` — Writes bulletin array to DynamoDB table
- `getAll()` — Scans all items from DynamoDB table
- `send(message)` — Sends email via nodemailer/Gmail SMTP

## Tech Stack

| Component       | Library                                  |
|-----------------|------------------------------------------|
| Compute         | AWS Lambda (Node.js 18.x)                |
| Infrastructure  | AWS SAM / CloudFormation                 |
| HTTP client     | Axios 1.x                                |
| HTML parsing    | Cheerio 1.x                              |
| Database        | DynamoDB (AWS SDK v3)                    |
| Email           | Nodemailer + SMTP transport              |
| Utilities       | Lodash                                   |

## Development

### Prerequisites
- Node.js
- npm
- AWS CLI (configured with credentials)
- AWS SAM CLI

### Install dependencies
```
npm install
```

### Deploy to AWS
```
npm run deploy
```
SAM will walk you through guided deployment on first run (stack name, region, parameters).

### Test locally with SAM
```
npm run invoke-local
```

### No test suite
There are no tests configured. `npm test` exits with an error placeholder.

## Code Conventions

- **Module system:** CommonJS (`require()` / `module.exports`)
- **Style:** No linter or formatter configured (no ESLint, Prettier)
- **Variables:** camelCase naming
- **Async patterns:** `async/await` throughout
- **No TypeScript** — plain JavaScript only

## File Structure

```
/
├── index.js          # Lambda handler (scraping, DB, email)
├── template.yaml     # SAM/CloudFormation template (Lambda, DynamoDB, schedule, API)
├── package.json      # Dependencies and metadata
├── package-lock.json # Locked dependency versions
├── .env.example      # Environment variable reference
└── .gitignore        # Excludes node_modules/, .env, .aws-sam/, samconfig.toml
```

## Environment Variables

All configured via CloudFormation parameters (see `template.yaml`):

| Variable         | Description                              |
|------------------|------------------------------------------|
| TABLE_NAME       | DynamoDB table name (set by CloudFormation) |
| SMTP_USERNAME    | Gmail address for sending notifications  |
| SMTP_PASSWORD    | Gmail App Password                       |
| EMAIL_TO         | Recipient email (defaults to SMTP_USERNAME) |
| TARGET_BULLETIN  | Bulletin key to watch for (e.g. March2026) |
