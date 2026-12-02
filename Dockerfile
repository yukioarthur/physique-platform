FROM node:24-bookworm-slim AS web
WORKDIR /workspace
COPY package.json package-lock.json ./
COPY apps/web/package.json ./apps/web/package.json
COPY packages/api-client/package.json ./packages/api-client/package.json
RUN npm ci --workspace @physique/web --include-workspace-root --no-audit --no-fund
COPY apps/web ./apps/web
COPY packages ./packages
COPY scripts ./scripts
RUN npm run web:build

FROM maven:3.9.14-eclipse-temurin-21 AS api
WORKDIR /workspace
COPY apps/api/pom.xml ./pom.xml
COPY apps/api/src ./src
COPY --from=web /workspace/apps/web/dist/ ./src/main/resources/static/
RUN mvn -B -DskipTests -Dphysique.artifact.name=physique package

FROM eclipse-temurin:21-jre-jammy
RUN groupadd --gid 10001 physique && useradd --uid 10001 --gid 10001 --no-create-home physique
WORKDIR /app
COPY --from=api /workspace/target/physique.jar ./app.jar
USER 10001:10001
ENV SPRING_PROFILES_ACTIVE=production
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=65", "-jar", "/app/app.jar"]
