package com.app.security;

import com.app.config.TestHealthConfig;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(classes = com.app.service.GatewayServiceApplication.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(TestHealthConfig.class)
class RejectedUrlTest {

    @LocalServerPort
    int port;

    @ParameterizedTest
    @CsvSource({
            "/api/stories/..%2f..%2fetc%2fpasswd/download, true, 400",
            "/api/stories/..%2f..%2fetc%2fpasswd/download, false, 400",
            "/api/stories/..%252f..%252fetc%252fpasswd/download, true, 400",
            "/api/stories/..%252f..%252fetc%252fpasswd/download, false, 400",
            "/api//stories, true, 400",
            "/error, true, 403",
            "/error, false, 403",
            "/api/stories, false, 401",
            "/not-a-route, true, 403"
    })
    void aMalformedUrlIsABadRequestAndNothingElseOpens(String path, boolean signedIn, int expected) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("X-Client-Platform", "ios")
                .header("X-Client-Version", "1.0.0")
                .header("X-Device-ID", "device-123");
        if (signedIn) {
            request.header("Authorization", "Bearer gateway-access-token");
        }

        HttpResponse<String> response = HttpClient.newHttpClient()
                .send(request.build(), HttpResponse.BodyHandlers.ofString());

        assertEquals(expected, response.statusCode(), response.body());
        assertFalse(response.body().contains("Exception"), response.body());
    }

    @Test
    void aClientThatSendsItsWholeOversizedBodyFirstCanStillReadTheRefusal() throws Exception {
        byte[] body = "x".repeat(10 * 1024 * 1024).getBytes(StandardCharsets.US_ASCII);
        try (Socket socket = new Socket("localhost", port)) {
            socket.setSoTimeout(10_000);
            OutputStream out = socket.getOutputStream();
            out.write(("POST /auth/google HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\n"
                    + "Content-Length: " + body.length + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            for (int sent = 0; sent < body.length; sent += 65_536) {
                out.write(body, sent, Math.min(65_536, body.length - sent));
            }
            out.flush();

            String status = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.US_ASCII)).readLine();

            assertTrue(status.startsWith("HTTP/1.1 413"), status);
        }
    }
}
