# syntax=docker/dockerfile:1
# Una sola imagen con la API y la web (ADR-0009). Construir desde la raíz: docker build -t ozin .

# ---- Web: build de producción de Angular ----
FROM node:24-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- API: JAR con la web dentro. Los tests se ejecutan en CI, antes de desplegar ----
FROM eclipse-temurin:21-jdk AS api
WORKDIR /build
COPY backend/ ./
COPY --from=web /web/dist/ozin-web/browser/ ozin-bootstrap/src/main/resources/static/
RUN ./mvnw -B -q -DskipTests package \
 && java -Djarmode=tools -jar ozin-bootstrap/target/ozin-api.jar extract --destination /app

# ---- Imagen final: solo el JRE y la aplicación, sin privilegios de root ----
FROM eclipse-temurin:21-jre
RUN useradd --system --no-create-home --uid 10001 ozin
WORKDIR /app
COPY --from=api /app/ ./

# Arranque de entrenamiento, sin base de datos: guarda las clases ya cargadas (CDS) para que la aplicación
# arranque antes. Los valores de esta orden solo existen aquí; no quedan en la imagen.
RUN OZIN_JWT_SECRET=solo-para-el-entrenamiento-no-es-un-secreto \
    java -Xlog:disable -Xlog:all=error:stderr -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh \
      -Dspring.flyway.enabled=false -Dspring.jpa.hibernate.ddl-auto=none \
      -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect \
      -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
      -jar ozin-api.jar

# Ajustes para 512 MB y muy poca CPU: recolector de un solo hilo y compilación rápida.
ENV JAVA_TOOL_OPTIONS="-XX:SharedArchiveFile=/app/app.jsa -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -XX:MaxRAMPercentage=45 -XX:MaxMetaspaceSize=160m -XX:ReservedCodeCacheSize=48m -Xss512k -XX:+ExitOnOutOfMemoryError"
# Los archivos son de root: el proceso puede leerlos, pero no modificarse a sí mismo.
USER ozin
EXPOSE 8080
CMD ["java", "-jar", "ozin-api.jar"]
