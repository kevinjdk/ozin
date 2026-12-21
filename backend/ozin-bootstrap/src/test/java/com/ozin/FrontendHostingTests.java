package com.ozin;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * En producción el mismo servidor entrega la web y la API (ADR-0009). Los archivos de prueba están en
 * {@code src/test/resources/static}, donde la imagen de Docker coloca el build de Angular.
 */
class FrontendHostingTests extends ApiTestSupport {

    @Test
    void theHomePageIsPublic() throws Exception {
        mockMvc.perform(get("/")).andExpect(status().isOk()).andExpect(forwardedUrl("index.html"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"/index.html", "/reservar", "/mis-citas", "/admin/estilistas", "/una/ruta/desconocida"})
    void appRoutesReturnTheAppSoReloadingAPageWorks(String path) throws Exception {
        mockMvc.perform(get(path))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_HTML))
                .andExpect(content().string(containsString("ozin-web de prueba")))
                // Siempre se revalida: es el archivo que apunta a la última versión publicada.
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, "no-cache"));
        mockMvc.perform(head(path)).andExpect(status().isOk());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/main-TEST1234.js", "/media/iconos-TEST1234.woff2"})
    void hashedFilesAreCachedForAYear(String path) throws Exception {
        mockMvc.perform(get(path))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("max-age=31536000")))
                .andExpect(header().string(HttpHeaders.CACHE_CONTROL, containsString("immutable")));
    }

    /** Devolver la página en lugar de un 404 haría que el navegador ejecutase HTML como si fuera JavaScript. */
    @ParameterizedTest
    @ValueSource(strings = {"/chunk-VIEJO.js", "/imagen.png", "/media/no-existe.woff2"})
    void missingFilesAreNotReplacedByTheApp(String path) throws Exception {
        mockMvc.perform(get(path)).andExpect(status().isNotFound());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api", "/api/v1/ruta-inexistente", "/actuator", "/actuator/env", "/v3/otra-cosa"})
    void backendRoutesStayClosedByDefault(String path) throws Exception {
        mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
        getWith(adminToken, path).andExpect(status().isForbidden());
    }

    @Test
    void onlyReadingIsPublicOutsideTheApi() throws Exception {
        mockMvc.perform(post("/reservar")).andExpect(status().isUnauthorized());
    }
}
