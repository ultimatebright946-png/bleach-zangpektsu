# Integration guide

1. Apply the SQL migration after checking for naming conflicts with your earlier phases.
2. Add your existing authentication middleware before `requireAuth`.
3. Ensure it populates `req.user` with a trusted database-backed identity.
4. Mount the router:
   ```js
   app.use('/api/moderation', moderationRouter);
   ```
5. Add Creator ID / owner identity using a server-side environment variable or trusted database role mapping. Never grant Creator status based on a display name.
6. Replace demo dashboard cards with API calls only after the corresponding protected endpoints are implemented.
7. Keep payment secret keys and database credentials server-side.
8. Log moderation changes to the append-only audit table; restrict update/delete access.

The included route examples deliberately return safe summaries or perform limited RBAC actions. They do not provide payment mutation, wallet adjustment, or Creator privilege escalation endpoints.
