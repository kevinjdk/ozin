package com.ozin.infrastructure.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.util.StringUtils;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;
import java.time.Duration;

/**
 * Entrega la web de Angular desde el mismo servidor que la API (ADR-0009), porque la cookie de sesión
 * exige que ambas compartan sitio. En desarrollo la sirve {@code ng serve} y estos archivos no existen.
 */
@Configuration(proxyBeanMethods = false)
class FrontendConfig implements WebMvcConfigurer {

    private static final String LOCATION = "classpath:/static/";

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Angular incluye un hash del contenido en el nombre: si el archivo cambia, cambia su URL.
        CacheControl forever = CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable();
        registry.addResourceHandler("/*.js", "/*.css")
                .addResourceLocations(LOCATION)
                .setCacheControl(forever);
        // Fuentes e iconos. La ubicación incluye la carpeta porque Spring descuenta de la ruta el prefijo del patrón.
        registry.addResourceHandler("/media/**")
                .addResourceLocations(LOCATION + "media/")
                .setCacheControl(forever);
        registry.addResourceHandler("/**")
                .addResourceLocations(LOCATION)
                .setCacheControl(CacheControl.noCache())
                .resourceChain(true)
                .addResolver(new AppRouteResolver());
    }

    /**
     * Rutas como {@code /reservar} solo existen dentro de Angular: al recargarlas hay que devolver la aplicación.
     * Un archivo que falta sí debe responder 404.
     */
    private static final class AppRouteResolver extends PathResourceResolver {

        private final Resource app = new ClassPathResource("static/index.html");

        @Override
        protected Resource getResource(String resourcePath, Resource location) throws IOException {
            Resource file = super.getResource(resourcePath, location);
            if (file != null) {
                return file;
            }
            boolean looksLikeAFile = StringUtils.getFilenameExtension(resourcePath) != null;
            return looksLikeAFile || !app.exists() ? null : app;
        }
    }
}
