# Build the React/Vite storefront.
FROM node:22-alpine AS frontend
WORKDIR /frontend
COPY package.json ./
RUN npm install
COPY . .
ARG VITE_API_BASE_URL=https://webora-api.onrender.com
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

# Build the ASP.NET Core API.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend/Webora.Api/Webora.Api.csproj ./
RUN dotnet restore
COPY backend/Webora.Api/ ./
RUN dotnet publish -c Release -o /app/publish /p:UseAppHost=false
RUN mkdir -p /app/publish/wwwroot
COPY --from=frontend /frontend/dist/ /app/publish/wwwroot/

# Runtime image serves both the API and storefront on one origin.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
ENV ASPNETCORE_URLS=http://0.0.0.0:10000
EXPOSE 10000
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "Webora.Api.dll"]
