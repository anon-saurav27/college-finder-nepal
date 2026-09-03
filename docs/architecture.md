# Architecture

The platform is organized as independently runnable clients backed by one Node.js/Express REST API. Prisma will own persistence access to PostgreSQL. Student, college, and admin portals are product boundaries to be implemented after the domain model is agreed.

AI/ML is explicitly out of scope for this phase and will later be treated as a separate service integration.
