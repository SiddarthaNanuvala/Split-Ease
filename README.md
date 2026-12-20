# SplitEase

SplitEase is an expense-splitting app for groups. Friends on a trip or flatmates sharing bills add what they paid, and the app works out who owes whom and the fewest payments needed to settle up.

The project has a second purpose: it demonstrates a complete DevOps delivery pipeline using **Docker, Git, GitLab CI/CD, and Kubernetes**. Every merge to `main` is tested, security-scanned, built into container images, and deployed to Kubernetes with no manual step.

## Contents

1. [The concept](#the-concept)
2. [Project status](#project-status)
3. [Architecture](#architecture)
4. [Tech stack](#tech-stack)
5. [Repository structure](#repository-structure)
6. [Step 1: Install the tools](#step-1-install-the-tools)
7. [Step 2: Run the app locally](#step-2-run-the-app-locally)
8. [Step 3: Build the remaining features](#step-3-build-the-remaining-features)
9. [Step 4: Test](#step-4-test)
10. [Step 5: Build the images](#step-5-build-the-images)
11. [Step 6: Set up the pipeline](#step-6-set-up-the-pipeline)
12. [Step 7: Deploy to Kubernetes](#step-7-deploy-to-kubernetes)
13. [Step 8: Verify security](#step-8-verify-security)
14. [API reference](#api-reference)
15. [Data model](#data-model)
16. [How the money logic works](#how-the-money-logic-works)
17. [How we work together](#how-we-work-together)
18. [Troubleshooting](#troubleshooting)
19. [Results](#results)
20. [Roadmap](#roadmap)

## The concept

A typical use:

1. Asha, Ben, and Chloé sign up and Asha creates a group called "Lisbon trip".
2. Asha pays 90.00 for dinner and splits it equally. Each person's share is 30.00.
3. Ben pays 30.00 for a taxi and splits it equally. Each share is 10.00.
4. The app shows the balances: Asha is owed 50.00, Ben owes 10.00, Chloé owes 40.00.
5. The app suggests a plan: Chloé pays Asha 40.00, Ben pays Asha 10.00.
6. Each person records their payment, and all balances return to zero.

Features:

- Sign-up and login with JWT authentication
- Groups and members
- Expenses split equally or by custom amounts
- Balance per member and a simplified "who pays whom" plan

## Project status

| Part | Status |
|---|---|
| Monorepo and workspaces | Done |
| Frontend shell (responsive layout) | Done |
| Auth API: register, login, token verification | Done |
| Health and readiness endpoints | Done |
| Database bootstrap | Done |
| Deployment scaffolding | Done |
| Expense API: groups, members, expenses | To build |
| Balances and settle plan | To build |
| Frontend screens for groups and expenses | To build |
| Network policies and pod hardening | To verify |

## Architecture

### The running application

```mermaid
flowchart LR
    user[Browser] --> ingress[Traefik ingress]
    ingress -->|/| fe[Frontend: React + Nginx :8080]
    ingress -->|/api/auth| auth[Auth API :4001]
    ingress -->|/api/groups| exp[Expense API :4002]
    auth --> authdb[(PostgreSQL: auth)]
    exp --> expdb[(PostgreSQL: expenses)]
    exp -->|user lookup| auth
```

| Component | What it does | Port |
|---|---|---|
| Frontend | React single-page app served by Nginx | 8080 |
| Auth API | Registration, login, issues JWTs signed with RS256 | 4001 |
| Expense API | Groups, expenses, balances, settlements | 4002 |
| PostgreSQL | One server, two databases: `auth` and `expenses` | 5432 |

How a request flows:

1. The browser loads the React app from the frontend.
2. The user logs in. The Auth API checks the password and returns a JWT signed with its **private** key.
3. The browser sends that JWT with every later request.
4. The Expense API checks the JWT using the **public** key. It never sees the private key and does not need to call the Auth API to do this.
5. The Expense API reads and writes the `expenses` database and returns JSON.

The two services never share a database. The Expense API stores user IDs with a copy of each display name. When someone adds a member by email, it asks the Auth API to look that user up.

### The delivery pipeline

```mermaid
flowchart LR
    push[Git push] --> test[Test: lint, tests, build]
    test --> scan[Scan: Gitleaks, Semgrep]
    scan --> build[Build images + Trivy gate]
    build --> registry[(Docker Hub)]
    registry --> deploy[Deploy via GitLab agent]
    deploy --> cluster[Kubernetes cluster: k3d]
```

The GitLab agent runs inside the cluster and connects outward to GitLab. That is how a pipeline on gitlab.com can deploy to a cluster on a laptop.

## Tech stack

| Area | Tools |
|---|---|
| Application | React, TypeScript, Node.js, Express, PostgreSQL |
| Testing | Node.js test runner, Supertest |
| Containers | Docker, Docker Compose |
| CI/CD | GitLab CI/CD, GitLab agent for Kubernetes, Docker Hub |
| Orchestration | Kubernetes (k3d), Kustomize, Traefik |
| Security | Gitleaks, Semgrep, Trivy |

## Repository structure

```
splitease/
├── apps/
│   ├── frontend/            # React app and Nginx config
│   ├── auth-service/        # Auth API
│   └── expense-service/     # Expense API
├── db/init/                 # SQL run once, on first database start
├── k8s/                     # Kubernetes manifests (Kustomize)
├── .gitlab/agents/          # GitLab agent configuration
├── .gitlab-ci.yml           # Pipeline definition
├── docker-compose.yml       # Local development
├── .env.example             # Template for local settings
└── dev-keys/                # Local JWT keys (never committed)
```

## Step 1: Install the tools

Install these on your machine:

- Git
- Docker Desktop
- Node.js (current LTS)
- kubectl
- k3d

Check each one works:

```bash
git --version
docker --version
node --version
kubectl version --client
k3d version
```

## Step 2: Run the app locally

1. Clone the repository:

   ```bash
   git clone https://gitlab.com/<your-username>/splitease.git
   cd splitease
   ```

2. Create your local settings file:

   ```bash
   cp .env.example .env
   ```

3. Generate the JWT key pair. The Auth API signs with the private key; the Expense API verifies with the public key.

   ```bash
   mkdir -p dev-keys
   openssl genrsa -out dev-keys/jwt_private.pem 2048
   openssl rsa -in dev-keys/jwt_private.pem -pubout -out dev-keys/jwt_public.pem
   chmod 600 dev-keys/jwt_private.pem
   ```

4. Start everything:

   ```bash
   docker compose up --build
   ```

5. Open http://localhost:8080, register an account, and log in.

To stop, press `Ctrl+C`, then run `docker compose down`. Add `-v` to also delete the database volume and start fresh.

## Step 3: Build the remaining features

Build in this order. Each line is one branch and one merge request.

### Auth API

- [ ] Validate input: email format, minimum password length, 409 on duplicate email
- [ ] Put `sub`, `email`, and `name` in the JWT, with a one-hour expiry
- [ ] Add `GET /api/auth/users/lookup?email=` (requires a token)
- [ ] Rate-limit login
- [ ] `/readyz` fails when the database is unreachable

### Expense API

- [ ] Migration runner and the five tables (see [Data model](#data-model))
- [ ] JWT middleware that verifies with the public key
- [ ] Groups: create, list, get. The creator becomes the first member.
- [ ] Members: add by email using the Auth lookup
- [ ] Split logic as pure functions (see [How the money logic works](#how-the-money-logic-works))
- [ ] Expenses: create (expense and splits in one transaction) and list
- [ ] Balances endpoint
- [ ] Settle-plan endpoint
- [ ] Settlements: record a payment

### Frontend

- [ ] API client that attaches the token and redirects to login on 401
- [ ] Login and register pages
- [ ] Group list and "create group"
- [ ] Group page with three tabs: Expenses, Balances, Settle up
- [ ] Add-expense form with equal and custom modes
- [ ] Settle-up screen with a "mark as paid" button
- [ ] Loading, empty, and error states on every screen

The frontend must call relative URLs such as `/api/groups`. That way the same build works in Docker Compose and in Kubernetes.

## Step 4: Test

```bash
npm ci
npm run lint
npm test
npm run build
```

What the tests should cover:

| Level | Covers |
|---|---|
| Unit | Equal-split remainders, custom-split validation, balances sum to zero, settle plan clears every debt |
| API | Register and login, 401 without a token, 403 for non-members, the full expense flow |
| Smoke | `/healthz` and `/readyz` on each service |

## Step 5: Build the images

Each app has its own Dockerfile. All three follow the same rules:

- Multi-stage build: compile in one stage, copy only the output into a small runtime stage
- Run as a non-root user
- A `.dockerignore` that excludes `node_modules`, `.git`, `.env`, and `dev-keys`

Images are published to Docker Hub:

- `siddartha6174/splitease-frontend`
- `siddartha6174/splitease-auth-service`
- `siddartha6174/splitease-expense-service`

One-time setup: create these three repositories in Docker Hub, set them to **Public**, and create an access token with read and write permission.

## Step 6: Set up the pipeline

The pipeline lives in `.gitlab-ci.yml`.

| Stage | Job | What it does |
|---|---|---|
| test | `node-checks` | Installs workspaces, lints, runs tests, builds |
| scan | `secret-scan` | Gitleaks checks Git history for leaked secrets |
| scan | `code-scan` | Semgrep checks for insecure code patterns |
| build | `build-images` | Builds images, scans them with Trivy, pushes only if the scan passes |
| deploy | `deploy` | On `main` only: applies the manifests and waits for a healthy rollout |

Setup:

1. In GitLab, go to **Settings → CI/CD → Variables** and add:

   | Variable | Value | Options |
   |---|---|---|
   | `DOCKERHUB_TOKEN` | Your Docker Hub access token | Masked, protected |
   | `KUBE_CONTEXT` | `<your-username>/splitease:splitease-agent` | Protected |

2. Go to **Settings → Repository → Protected branches** and protect `main`: no direct pushes, merge requests only.

3. Go to **Settings → Merge requests** and require the pipeline to pass before merging.

Images are tagged with `latest` and the short commit SHA. The deploy job uses the SHA tag, so every running pod traces back to exact code and Kubernetes always sees a new version to roll out.

## Step 7: Deploy to Kubernetes

1. Stop Docker Compose if it is running, then create the cluster:

   ```bash
   k3d cluster create splitease -p "8081:80@loadbalancer"
   ```

2. Connect the cluster to GitLab. Go to **Operate → Kubernetes clusters → Connect a cluster**, select `splitease-agent`, and run the Helm command GitLab shows you.

3. Create the namespace and secrets. Replace `<strong-password>` with your own value, the same one in all three places.

   ```bash
   kubectl create namespace splitease

   kubectl -n splitease create secret generic postgres-env \
     --from-literal=POSTGRES_USER=splitease \
     --from-literal=POSTGRES_PASSWORD='<strong-password>'

   kubectl -n splitease create secret generic auth-service-env \
     --from-literal=DATABASE_URL='postgres://splitease:<strong-password>@postgres:5432/auth'

   kubectl -n splitease create secret generic expense-service-env \
     --from-literal=DATABASE_URL='postgres://splitease:<strong-password>@postgres:5432/expenses'

   kubectl -n splitease create secret generic auth-jwt-keys \
     --from-file=private.pem=dev-keys/jwt_private.pem \
     --from-file=public.pem=dev-keys/jwt_public.pem
   ```

4. Deploy by hand the first time, to confirm the manifests work:

   ```bash
   kubectl apply -k k8s/
   kubectl -n splitease get pods
   ```

   Wait until every pod shows `Running` and `1/1`.

5. Open http://localhost:8081.

6. From now on, merge a change to `main`. The pipeline builds, scans, publishes, and deploys it for you.

What the manifests in `k8s/` contain:

| Resource | Purpose |
|---|---|
| StatefulSet + volume claim | PostgreSQL with persistent storage |
| Deployment + Service (×3) | Frontend, Auth API, Expense API |
| Ingress | Routes `/`, `/api/auth`, and `/api/groups` |
| NetworkPolicy | Denies all traffic, then allows only required paths |
| `kustomization.yaml` | Ties the files together and sets image tags |

## Step 8: Verify security

| Control | How to check it |
|---|---|
| No secrets in Git | The `secret-scan` job passes |
| Vulnerability gate | `build-images` fails if Trivy finds HIGH or CRITICAL issues |
| Non-root containers | `kubectl -n splitease exec deploy/auth-service -- id` shows a non-zero UID |
| Read-only filesystem | Writing a file inside an app pod fails |
| Network policies | From the frontend pod, a connection to `postgres:5432` times out |
| Private key isolation | Only the Auth API pod mounts `private.pem` |
| Protected deploys | The `deploy` job runs only on `main` |

Allowed network paths, and nothing else:

- Traefik → frontend, Auth API, Expense API
- Auth API and Expense API → PostgreSQL on 5432
- Expense API → Auth API on 4001
- Every pod → cluster DNS on port 53

## API reference

All Expense API routes need the header `Authorization: Bearer <token>`. The caller must be a member of the group.

| Method | Path | Description | Status |
|---|---|---|---|
| POST | `/api/auth/register` | Create an account | Done |
| POST | `/api/auth/login` | Return a JWT | Done |
| GET | `/api/auth/me` | Current user | Done |
| GET | `/api/auth/users/lookup?email=` | Find a user by email | Planned |
| GET | `/api/groups` | List my groups | Planned |
| POST | `/api/groups` | Create a group | Planned |
| GET | `/api/groups/:id` | Group details and members | Planned |
| POST | `/api/groups/:id/members` | Add a member by email | Planned |
| GET | `/api/groups/:id/expenses` | List expenses | Planned |
| POST | `/api/groups/:id/expenses` | Add an expense with its splits | Planned |
| GET | `/api/groups/:id/balances` | Net balance per member | Planned |
| GET | `/api/groups/:id/settle-plan` | Simplified list of payments | Planned |
| POST | `/api/groups/:id/settlements` | Record a payment | Planned |

Each service also exposes `/healthz` (the process is alive) and `/readyz` (the database is reachable).

Example: add an expense.

```http
POST /api/groups/7b1e.../expenses
Authorization: Bearer <token>
Content-Type: application/json

{
  "description": "Dinner",
  "amountCents": 9000,
  "paidBy": "<user-id>",
  "splitType": "equal",
  "splits": [
    { "userId": "<user-id-1>" },
    { "userId": "<user-id-2>" },
    { "userId": "<user-id-3>" }
  ]
}
```

For `"splitType": "custom"`, each entry in `splits` also carries `shareCents`.

Error codes: 400 invalid input, 401 missing or bad token, 403 not a group member, 404 not found, 409 conflict.

## Data model

All money is stored as whole cents in integer columns.

**Database `auth`**

| Table | Columns |
|---|---|
| `users` | `id`, `email` (unique), `password_hash`, `display_name`, `created_at` |

**Database `expenses`**

| Table | Columns |
|---|---|
| `groups` | `id`, `name`, `currency`, `created_by`, `created_at` |
| `group_members` | `group_id`, `user_id`, `display_name`, `joined_at` |
| `expenses` | `id`, `group_id`, `paid_by`, `description`, `amount_cents`, `split_type`, `created_by`, `created_at` |
| `expense_splits` | `expense_id`, `user_id`, `share_cents` |
| `settlements` | `id`, `group_id`, `from_user`, `to_user`, `amount_cents`, `created_at` |

`db/init` only creates the two databases. Tables are created by migration files that each service applies when it starts.

## How the money logic works

**Equal split.** Divide the amount by the number of people. Leftover cents go one each to the first members in a fixed order. Example: 10.00 among three people gives 3.34, 3.33, 3.33.

**Custom split.** The shares must add up exactly to the total, or the request is rejected.

**Balance.** For each member:

```
net = paid for expenses − own shares + settlements paid − settlements received
```

A positive net means the member is owed money. The nets in a group always add up to zero.

**Settle plan.**

1. Separate members into those who owe and those who are owed.
2. The person who owes the most pays the person owed the most, up to the smaller of the two amounts.
3. Remove anyone who reaches zero and repeat.

A group of n people needs at most n − 1 payments.

## How we work together

- `main` is protected. All work happens on branches and arrives through merge requests.
- Branch names: `feat/add-expense`, `fix/login-error`, `ci/trivy-gate`.
- A merge request needs a passing pipeline and one approval from the other person.
- Keep merge requests small. One task, one branch.
- Tasks live as GitLab issues on one board: To do, Doing, Review, Done.
- Never commit `.env` or anything in `dev-keys/`.

Daily routine:

```bash
git checkout main
git pull
git checkout -b feat/my-task
# ...work, commit...
git push -u origin feat/my-task
# open a merge request in GitLab
```

## Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| Port 8080 already in use | Another program, or Compose is still running. Run `docker compose down`. |
| Database changes do not appear | `db/init` runs only on an empty volume. Run `docker compose down -v` and start again. |
| 401 on every Expense API call | The public key does not match the private key. Regenerate both and restart. |
| Pod stuck in `ImagePullBackOff` | The Docker Hub repository is private or the tag does not exist. |
| Pod stuck in `CrashLoopBackOff` | Run `kubectl -n splitease logs <pod>`. Usually a missing secret or a wrong `DATABASE_URL`. |
| Services cannot find each other after adding network policies | The DNS rule is missing. Allow port 53 to cluster DNS. |
| Pipeline deploy cannot reach the cluster | Check `KUBE_CONTEXT` and that the agent pod is running in the cluster. |
| Deploy succeeds but the app does not change | The manifest still points at `latest`. Deploy the commit SHA tag. |

## Results

| Metric | Value |
|---|---|
| Pipeline duration, push to live | _TODO_ |
| Image size, auth service | _TODO_ |
| HIGH/CRITICAL vulnerabilities | _TODO_ |
| Test coverage | _TODO_ |

## Roadmap

- [ ] Prometheus and Grafana monitoring
- [ ] Deploy to AWS with Terraform
- [ ] GitOps with Argo CD

## Authors

Siddartha Nanuvala · [LinkedIn](http://www.linkedin.com/in/siddartha-nanuvala)

<Friend's name> · <link>
