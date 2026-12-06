# ===== Stage 1: build =====
FROM maven:3.9-eclipse-temurin-23 AS build
WORKDIR /build

# Cache dependencies (speeds up rebuilds when only src changes)
COPY pom.xml .
RUN mvn dependency:go-offline -B || true

# Build the jar
COPY src ./src
RUN mvn clean package -DskipTests -B

# ===== Stage 2: runtime =====
FROM eclipse-temurin:23-jre
WORKDIR /app
COPY --from=build /build/target/*.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
