# Despliegue

La aplicación se publica como una sola imagen de Docker en [Render](https://render.com), con la base de datos en
[Neon](https://neon.com). Ambos en su plan gratuito. Los motivos están en el [ADR-0009](adr/0009-despliegue-en-una-imagen.md).

## 1. Base de datos en Neon

1. Crea un proyecto con **PostgreSQL 17** en la región **AWS US East 1 (N. Virginia)**, la misma zona que el servicio.
2. En **Connect**, desactiva **Connection pooling** y copia la cadena de conexión. Tiene esta forma:
   `postgresql://USUARIO:CONTRASEÑA@SERVIDOR/BASE?sslmode=require&channel_binding=require`
3. Sepárala en las tres variables del paso siguiente.

La conexión directa, sin `-pooler` en el nombre del servidor, es necesaria para que Flyway aplique las migraciones.

## 2. Aplicación en Render

1. En Render, elige **New → Blueprint** y conecta este repositorio. Render lee [`render.yaml`](../render.yaml).
2. Completa los valores que pide:

| Variable | Valor |
|---|---|
| `DB_URL` | `jdbc:postgresql://SERVIDOR/BASE?sslmode=require&channelBinding=require` |
| `DB_USERNAME` | El usuario de Neon |
| `DB_PASSWORD` | La contraseña de Neon |
| `OZIN_ADMIN_EMAIL` | El email del administrador |
| `OZIN_ADMIN_PASSWORD` | Al menos 8 caracteres, una mayúscula y un número. Úsala solo aquí |

Render genera `OZIN_JWT_SECRET` y define el resto. El primer arranque tarda varios minutos: crea el esquema con 0,1 CPU.
Después, cada cambio en `main` se despliega solo cuando el CI termina en verde.

## 3. Mantenerla despierta

Render duerme el servicio tras 15 minutos sin visitas, y despertarlo toma más de 3 minutos. Para evitarlo, crea un monitor HTTP en
un servicio como [UptimeRobot](https://uptimerobot.com), cada 5 minutos, a esta dirección:

```
https://TU-SERVICIO.onrender.com/actuator/health/readiness
```

Esa ruta no consulta la base de datos, así que Neon puede suspenderse y no gasta horas gratuitas. Render incluye 750 horas al
mes, suficientes para **un** servicio siempre encendido.

## 4. Datos de demostración

```bash
OZIN_URL=https://TU-SERVICIO.onrender.com OZIN_ADMIN_EMAIL=... OZIN_ADMIN_PASSWORD=... \
DEMO_PASSWORD=... DEMO_APPOINTMENTS=true node scripts/seed-demo.mjs
```

Crea servicios, dos estilistas, clientes ficticios y citas para los próximos días. Si ya hay servicios, no hace nada.

## Probar la imagen en local

```bash
docker compose up -d
docker build -t ozin .
docker run --rm -p 8080:8080 --memory 512m \
  -e DB_URL=jdbc:postgresql://host.docker.internal:5432/ozin \
  -e OZIN_JWT_SECRET="$(openssl rand -base64 48)" \
  -e OZIN_ADMIN_EMAIL=admin@example.com -e OZIN_ADMIN_PASSWORD='elige-una-Clave1' ozin
```

La web y la API quedan en http://localhost:8080. Añade `--cpus 0.1` para reproducir la velocidad del plan gratuito.
