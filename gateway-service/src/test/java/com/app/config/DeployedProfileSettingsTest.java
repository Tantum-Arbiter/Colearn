package com.app.config;

import com.app.filter.MetricsFilter;
import com.app.security.CloudflareValidationFilter;
import com.app.security.JwtAuthenticationFilter;
import com.app.security.RateLimitingFilter;
import com.app.security.RequestValidationFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.cors.CorsConfiguration;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;

/**
 * The settings files of the two deployed profiles, read the way the server reads them.
 */
class DeployedProfileSettingsTest {

    @Configuration
    static class NoBeans {
    }

    @ParameterizedTest(name = "{0} answers a page on {1}: {2}")
    @CsvSource({
            "prod, https://earlyroots.co.uk, true",
            "prod, https://www.earlyroots.co.uk, true",
            "prod, https://api.earlyroots.co.uk, true",
            "prod, https://assets.earlyroots.co.uk, true",
            "prod, https://colearnwithfreya.co.uk, true",
            "prod, https://www.colearnwithfreya.co.uk, true",
            "prod, https://app.colearnwithfreya.co.uk, true",
            "prod, https://assets.colearnwithfreya.co.uk, true",
            "prod, http://localhost:3000, false",
            "prod, http://127.0.0.1:8081, false",
            "prod, exp://localhost:8081, false",
            "prod, http://earlyroots.co.uk, false",
            "prod, https://earlyroots.co.uk.example.com, false",
            "prod, https://example.com, false",
            "gcp-dev, https://earlyroots.co.uk, true",
            "gcp-dev, https://www.earlyroots.co.uk, true",
            "gcp-dev, https://colearnwithfreya.co.uk, true",
            "gcp-dev, http://localhost:3000, true",
            "gcp-dev, exp://localhost:8081, true",
            "gcp-dev, https://example.com, false",
    })
    void answersOnlyPagesOnTheSitesListed(String profile, String origin, boolean allowed) {
        CorsConfiguration cors = corsOf(profile);

        String answered = cors.checkOrigin(origin);

        assertEquals(allowed ? origin : null, answered);
    }

    @ParameterizedTest(name = "prod accepts the {0} header from a page: {1}")
    @CsvSource({
            "Authorization, true",
            "Content-Type, true",
            "X-Device-ID, true",
            "X-Device-Type, true",
            "X-Client-Platform, true",
            "X-Client-Version, true",
            "X-App-Version, true",
            "X-OS-Version, true",
            "X-Device-Brand, true",
            "X-Device-Manufacturer, true",
            "X-Something-Else, false",
    })
    void acceptsOnlyTheHeadersListedInProduction(String header, boolean allowed) {
        CorsConfiguration cors = corsOf("prod");

        List<String> accepted = cors.checkHeaders(List.of(header));

        if (allowed) {
            assertNotNull(accepted);
        } else {
            assertNull(accepted);
        }
    }

    @ParameterizedTest(name = "{0}: {1} straight to the server, not through Cloudflare, gets {2}")
    @CsvSource({
            "prod, /auth/status, 200",
            "prod, /auth/google, 403",
            "prod, /auth/refresh, 403",
            "prod, /api/stories, 403",
            "prod, /private/healthcheck, 403",
    })
    void letsOnlyTheContainersOwnHealthCheckPastCloudflare(String profile, String path, int status) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", path);
        request.addHeader("User-Agent", "HealthCheck/1.0");

        assertEquals(status, statusFrom(profile, request));
    }

    @ParameterizedTest(name = "a request through Cloudflare reaches {0}")
    @CsvSource({"/auth/status", "/auth/google", "/api/stories"})
    void letsCloudflareThroughWithNoUserAgentListed(String path) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", path);
        request.addHeader("CF-Ray", "8a1b2c3d4e5f-LHR");

        assertEquals(200, statusFrom("prod", request));
    }

    private static int statusFrom(String profile, MockHttpServletRequest request) throws Exception {
        CloudflareValidationFilter filter = new CloudflareValidationFilter();
        MockHttpServletResponse response = new MockHttpServletResponse();
        try (ConfigurableApplicationContext context = settingsOf(profile)) {
            context.getAutowireCapableBeanFactory().autowireBean(filter);
        }

        filter.doFilter(request, response, new MockFilterChain());

        return response.getStatus();
    }

    private static CorsConfiguration corsOf(String profile) {
        try (ConfigurableApplicationContext context = settingsOf(profile)) {
            SecurityConfig securityConfig = new SecurityConfig(
                    mock(JwtAuthenticationFilter.class),
                    mock(RequestValidationFilter.class),
                    mock(RateLimitingFilter.class),
                    mock(SecurityHeadersConfig.SecurityHeadersFilter.class),
                    mock(MetricsFilter.class),
                    new ObjectMapper(),
                    context.getEnvironment());
            context.getAutowireCapableBeanFactory().autowireBean(securityConfig);
            return securityConfig.corsConfigurationSource().getCorsConfiguration(new MockHttpServletRequest("GET", "/api/stories"));
        }
    }

    private static ConfigurableApplicationContext settingsOf(String profile) {
        return new SpringApplicationBuilder(NoBeans.class)
                .web(WebApplicationType.NONE)
                .profiles(profile)
                .run("--spring.main.banner-mode=off", "--spring.main.register-shutdown-hook=false");
    }
}
