FROM eclipse-temurin:21-jdk-noble AS builder

WORKDIR /app
COPY gradlew build.gradle settings.gradle ./
COPY gradle ./gradle
RUN mkdir -p lib && \
    curl -fsSL https://github.com/se-buw/alloy-diff/releases/download/v6.3.0/org.alloytools.alloy.dist.jar \
        -o lib/diff.jar && \
    sed -i -e 's/\r$//' gradlew && \
    chmod +x gradlew

COPY src ./src
COPY entrypoint.sh ./entrypoint.sh
RUN sed -i -e 's/\r$//' entrypoint.sh && \
    chmod +x entrypoint.sh && \
    ./gradlew bootJar --no-daemon

FROM eclipse-temurin:21-jre-noble

WORKDIR /app
COPY --from=builder /app/build/libs/fmp.alloy.api-0.0.1.jar ./app.jar
COPY --from=builder /app/entrypoint.sh ./entrypoint.sh
COPY lib/libminisat.so ./lib/libminisat.so

EXPOSE 8080

ENTRYPOINT ["/app/entrypoint.sh"]
