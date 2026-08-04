# ---- 1. frontend ----
# Vite scrie în ../Burp.Api/wwwroot (vezi vite.config.ts), adică /Burp.Api/wwwroot aici.
FROM node:22-alpine AS web
WORKDIR /web
COPY src/burp-web/package.json src/burp-web/package-lock.json ./
RUN npm ci
COPY src/burp-web/ ./
RUN npm run build

# ---- 2. backend ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src
COPY Burp.slnx ./
COPY src/Burp.Api/ src/Burp.Api/
RUN dotnet publish src/Burp.Api/Burp.Api.csproj -c Release -o /app --no-self-contained

# ---- 3. imaginea finală ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app

COPY --from=api /app ./
COPY --from=web /Burp.Api/wwwroot ./wwwroot

# Baza stă pe /data ca să poată fi montat un volum peste ea (Fly volume, Render disk).
# Fără volum montat, /data e efemer: datele dispar la fiecare restart.
ENV BURP_DB_PATH=/data/burp.db
ENV ASPNETCORE_HTTP_PORTS=8080
RUN mkdir -p /data

EXPOSE 8080
ENTRYPOINT ["dotnet", "Burp.Api.dll"]
