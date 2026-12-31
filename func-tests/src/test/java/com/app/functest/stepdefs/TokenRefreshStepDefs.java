package com.app.functest.stepdefs;

import io.cucumber.java.en.Given;
import io.cucumber.java.en.Then;
import io.cucumber.java.en.When;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.*;

public class TokenRefreshStepDefs extends BaseStepDefs {

    private String refreshToken;
    private String oldRefreshToken;
    private List<Response> concurrentResponses;

    @Given("I have a valid refresh token")
    public void iHaveAValidRefreshToken() {
        Response signIn = applyDefaultClientHeaders(given())
            .header("Content-Type", "application/json")
            .body(Map.of("idToken", "mock-id-token-" + System.currentTimeMillis()))
            .when()
            .post("/auth/google");
        assertEquals(200, signIn.getStatusCode(), signIn.getBody().asString());

        this.refreshToken = signIn.jsonPath().getString("tokens.refreshToken");
        this.oldRefreshToken = this.refreshToken;
    }

    @When("I send my refresh token to {string}")
    public void iSendMyRefreshTokenTo(String endpoint) {
        lastResponse = postRefreshToken(endpoint);
    }

    private Response postRefreshToken(String endpoint) {
        return applyDefaultClientHeaders(given())
            .header("Content-Type", "application/json")
            .body(Map.of("refreshToken", refreshToken))
            .when()
            .post(endpoint);
    }

    @When("I send a POST request to {string} with raw body:")
    public void iSendAPostRequestWithRawBody(String endpoint, String rawBody) {
        lastResponse = applyDefaultClientHeaders(given())
            .header("Content-Type", "application/json")
            .body(rawBody)
            .when()
            .post(endpoint);
    }

    @When("I send a POST request to {string} without Content-Type header with body:")
    public void iSendAPostRequestWithoutContentTypeHeader(String endpoint, String body) {
        lastResponse = applyDefaultClientHeaders(given())
            .body(body)
            .when()
            .post(endpoint);
    }

    @When("I send my refresh token to {string} {int} times at once")
    public void iSendMyRefreshTokenAtOnce(String endpoint, int count) throws ExecutionException, InterruptedException {
        concurrentResponses = new ArrayList<>();
        List<CompletableFuture<Response>> futures = new ArrayList<>();

        for (int i = 0; i < count; i++) {
            CompletableFuture<Response> future = CompletableFuture.supplyAsync(() -> postRefreshToken(endpoint));
            futures.add(future);
        }

        // Wait for all requests to complete
        CompletableFuture.allOf(futures.toArray(new CompletableFuture[0])).get();

        for (CompletableFuture<Response> future : futures) {
            concurrentResponses.add(future.get());
        }
    }

    @Then("the new refresh token should be different from the old one")
    public void theNewRefreshTokenShouldBeDifferent() {
        assertNotNull(lastResponse, "No response received");
        String newRefreshToken = lastResponse.jsonPath().getString("tokens.refreshToken");
        assertNotNull(newRefreshToken, "New refresh token is null");
        assertNotEquals(oldRefreshToken, newRefreshToken, "Refresh token should be rotated");
    }

    @Then("at least {int} request should return status {int}")
    public void atLeastOneRequestShouldReturnStatus(int minCount, int expectedStatus) {
        assertNotNull(concurrentResponses, "No concurrent responses received");
        long successCount = concurrentResponses.stream()
            .filter(r -> r.getStatusCode() == expectedStatus)
            .count();
        assertTrue(successCount >= minCount,
            String.format("Expected at least %d requests with status %d, but got %d",
                minCount, expectedStatus, successCount));
    }

    @Then("the successful response should have field {string}")
    public void theSuccessfulResponseShouldHaveField(String fieldPath) {
        assertNotNull(concurrentResponses, "No concurrent responses received");
        Response successResponse = concurrentResponses.stream()
            .filter(r -> r.getStatusCode() == 200)
            .findFirst()
            .orElseThrow(() -> new AssertionError("No successful response found"));

        Object value = successResponse.jsonPath().get(fieldPath);
        assertNotNull(value, "Field '" + fieldPath + "' is null in successful response");
    }

    @Then("the response field {string} should be a future timestamp")
    public void theResponseFieldShouldBeAFutureTimestamp(String fieldPath) {
        assertNotNull(lastResponse, "No response received");
        Long timestamp = lastResponse.jsonPath().getLong(fieldPath);
        assertNotNull(timestamp, "Timestamp field is null");

        long currentTime = System.currentTimeMillis();
        assertTrue(timestamp > currentTime,
            String.format("Timestamp %d should be in the future (current: %d)", timestamp, currentTime));
    }

    @Then("the token expiration should be approximately {int} seconds from now")
    public void theTokenExpirationShouldBeApproximately(int expectedSeconds) {
        assertNotNull(lastResponse, "No response received");
        Long expiresAt = lastResponse.jsonPath().getLong("tokens.expiresAt");
        assertNotNull(expiresAt, "expiresAt field is null");

        long currentTime = System.currentTimeMillis();
        long expectedExpiration = currentTime + (expectedSeconds * 1000L);
        long tolerance = 10000; // 10 seconds tolerance

        long difference = Math.abs(expiresAt - expectedExpiration);
        assertTrue(difference < tolerance,
            String.format("Token expiration %d is not within %d ms of expected %d (difference: %d)",
                expiresAt, tolerance, expectedExpiration, difference));
    }
}

