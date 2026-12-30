# The copy and its check, with Postgres 17's own tools, for when the machine
# has older ones (Replit has 16, and pg_dump can't read a newer server).
#
#   docker build -t doorlink-copy -f scripts/ops/copy.Dockerfile .
#   docker run --rm -e SOURCE_DATABASE_URL -e TARGET_DATABASE_URL doorlink-copy
#
# If Supabase is newer than 17, change the number below to match.
FROM node:22-slim AS node
FROM postgres:17
COPY --from=node /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY scripts/ops ./scripts/ops
COPY prisma/rls.sql ./prisma/rls.sql
USER postgres
ENTRYPOINT []
CMD ["bash", "-c", "scripts/ops/copy-database.sh && node scripts/ops/verify-copy.mjs"]
