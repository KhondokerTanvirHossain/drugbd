FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
# The Gradle wrapper, plugins and dependencies first, in a layer of their own: a build cache (CI keeps one in the GitHub
# Actions cache) reuses it until the build files change, so most builds download nothing from Maven Central.
COPY gradlew settings.gradle.kts build.gradle.kts ./
COPY gradle gradle
RUN ./gradlew resolveDependencies --no-daemon
COPY . .
RUN ./gradlew bootJar -x test --no-daemon
FROM eclipse-temurin:21-jre
COPY --from=build /src/build/libs/*.jar /app.jar
USER 1000
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app.jar"]
