package com.app.config;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.math.BigInteger;
import java.security.KeyFactory;
import java.security.NoSuchAlgorithmException;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.InvalidKeySpecException;
import java.security.spec.RSAPublicKeySpec;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Configuration
public class JwtConfig {

    private static final Logger logger = LoggerFactory.getLogger(JwtConfig.class);
    private final Environment environment;

    // Read under both names the deployments have used; verifySecret() refuses to start without a real one
    @Value("${app.jwt.secret:${jwt.secret:}}")
    private String jwtSecret;

    /** The placeholder that shipped in this file for a long time; a deployment still signing with it must not start. */
    private static final String KNOWN_PLACEHOLDER_SECRET = "default-secret-change-in-production";
    // The test profile signs in these tokens and no others: what the functional tests send, so that
    // garbage, injection payloads and real-looking JWTs are refused there as they are everywhere else.
    private static final java.util.regex.Pattern TEST_GOOGLE_TOKEN = java.util.regex.Pattern.compile("^(valid-google-[a-z0-9-]+|mock-id-token-[0-9]+)$");
    private static final java.util.regex.Pattern TEST_APPLE_TOKEN = java.util.regex.Pattern.compile("^valid-apple-[a-z0-9-]+$");
    private static final java.util.regex.Pattern TEST_FIREBASE_TOKEN = java.util.regex.Pattern.compile("^(test-)?firebase-id-token$");
    private static final int MIN_SECRET_LENGTH = 32;

    @jakarta.annotation.PostConstruct
    public void verifyProfiles() {
        if (environment == null || !environment.acceptsProfiles(Profiles.of("test"))) {
            return;
        }
        for (String deployed : new String[] {"prod", "gcp-dev"}) {
            if (environment.acceptsProfiles(Profiles.of(deployed))) {
                throw new IllegalStateException(
                        "The test profile signs in stub tokens and must never be active beside the " + deployed + " profile");
            }
        }
    }

    @jakarta.annotation.PostConstruct
    public void verifySecret() {
        String secret = jwtSecret == null ? "" : jwtSecret.trim();
        if (secret.isEmpty()) {
            throw new IllegalStateException("No JWT signing secret configured: set APP_JWT_SECRET (or JWT_SECRET) to at least "
                    + MIN_SECRET_LENGTH + " random characters");
        }
        if (secret.equals(KNOWN_PLACEHOLDER_SECRET)) {
            throw new IllegalStateException("The JWT signing secret is the committed placeholder; set a real APP_JWT_SECRET");
        }
        if (secret.length() < MIN_SECRET_LENGTH) {
            throw new IllegalStateException("The JWT signing secret is too short: at least " + MIN_SECRET_LENGTH + " characters are required");
        }
    }

    @Value("${app.jwt.expiration:900}") // 15 minutes
    private int jwtExpirationInSeconds;

    @Value("${app.jwt.refresh-expiration:604800}") // 7 days
    private int refreshExpirationInSeconds;

    @Value("${google.oauth.client-id:}")
    private String googleClientId;

    @Value("${google.oauth.ios-client-id:}")
    private String googleIosClientId;

    @Value("${google.oauth.android-client-id:}")
    private String googleAndroidClientId;

    @Value("${apple.oauth.client-id:}")
    private String appleClientId;

    @Value("${apple.oauth.expo-client-id:host.exp.Exponent}")
    private String appleExpoClientId;

    private static final String GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
    private static final String GOOGLE_ISSUER = "https://accounts.google.com";
    private static final String APPLE_KEYS_URL = "https://appleid.apple.com/auth/keys";
    private static final String APPLE_ISSUER = "https://appleid.apple.com";
    private static final String FIREBASE_KEYS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

    private static final String[] cdnUrlEncodedSelection = {"gcp-dev-cdn-1", "gcp-dev-cdn-2", "prod", ""};


    @Value("${firebase.project-id:}")
    private String firebaseProjectId;

    private final Map<String, RSAPublicKey> publicKeyCache = new ConcurrentHashMap<>();
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final com.app.service.ApplicationMetricsService metricsService;

    public JwtConfig(Environment environment,
                     @Qualifier("defaultRestTemplate") RestTemplate restTemplate,
                     com.app.service.ApplicationMetricsService metricsService) {
        this.environment = environment;
        this.restTemplate = restTemplate;
        this.metricsService = metricsService;
    }

    @Bean
    public Algorithm jwtAlgorithm() {
        return Algorithm.HMAC256(jwtSecret);
    }

    @Bean
    public JWTVerifier jwtVerifier() {
        return JWT.require(jwtAlgorithm())
                .withIssuer("grow-with-freya-gateway")
                .build();
    }

    public DecodedJWT validateGoogleIdToken(String idToken) throws JWTVerificationException {
        if (environment != null && environment.acceptsProfiles(Profiles.of("test"))) {
            if (idToken == null || idToken.isBlank()) {
                throw new JWTVerificationException("Invalid Google ID token: empty");
            }
            String lower = idToken.toLowerCase();
            if (lower.contains("expired")) {
                throw new JWTVerificationException("Token has expired");
            }
            if (lower.contains("invalid")) {
                throw new JWTVerificationException("Invalid Google ID token");
            }
            if (!TEST_GOOGLE_TOKEN.matcher(idToken).matches()) {
                throw new JWTVerificationException("Invalid Google ID token");
            }
            String subject = "test-google-user";
            if (idToken.startsWith("mock-id-token-")) {
                String timestamp = idToken.substring("mock-id-token-".length());
                subject = "google-" + timestamp;
            }
            String fake = JWT.create()
                    .withIssuer(GOOGLE_ISSUER)
                    .withSubject(subject)
                    .withClaim("email", "test.user@gmail.com")
                    .withIssuedAt(new java.util.Date())
                    .withExpiresAt(new java.util.Date(System.currentTimeMillis() + 3600_000))
                    .sign(jwtAlgorithm());
            return JWT.decode(fake);
        }
        try {
            DecodedJWT decodedHeader = JWT.decode(idToken);
            String keyId = decodedHeader.getKeyId();
            if (keyId == null) {
                throw new JWTVerificationException("Missing key ID in token header");
            }

            String tokenAudience = decodedHeader.getAudience() != null && !decodedHeader.getAudience().isEmpty()
                ? decodedHeader.getAudience().get(0) : null;

            String expectedAudience = determineGoogleAudience(tokenAudience);
            if (expectedAudience == null) {
                throw new JWTVerificationException("The Claim 'aud' value doesn't contain the required audience.");
            }

            RSAPublicKey publicKey = getGooglePublicKey(keyId);
            Algorithm algorithm = Algorithm.RSA256(publicKey, null);
            JWTVerifier verifier = JWT.require(algorithm)
                    .withIssuer(GOOGLE_ISSUER)
                    .withAudience(expectedAudience)
                    .build();
            return verifier.verify(idToken);
        } catch (Exception e) {
            throw new JWTVerificationException("Invalid Google ID token: " + e.getMessage(), e);
        }
    }

    private String determineGoogleAudience(String tokenAudience) {
        if (tokenAudience == null) {
            return null;
        }
        if (tokenAudience.equals(googleClientId)) {
            return googleClientId;
        }
        if (googleIosClientId != null && !googleIosClientId.isEmpty() && tokenAudience.equals(googleIosClientId)) {
            return googleIosClientId;
        }
        if (googleAndroidClientId != null && !googleAndroidClientId.isEmpty() && tokenAudience.equals(googleAndroidClientId)) {
            return googleAndroidClientId;
        }
        return null;
    }

    public DecodedJWT validateAppleIdToken(String idToken) throws JWTVerificationException {
        if (environment != null && environment.acceptsProfiles(Profiles.of("test"))) {
            if (idToken == null || idToken.isBlank()) {
                throw new JWTVerificationException("Invalid Apple ID token: empty");
            }
            String lower = idToken.toLowerCase();
            if (lower.contains("expired")) {
                throw new JWTVerificationException("Token has expired");
            }
            if (lower.contains("invalid")) {
                throw new JWTVerificationException("Invalid Apple ID token");
            }
            if (!TEST_APPLE_TOKEN.matcher(idToken).matches()) {
                throw new JWTVerificationException("Invalid Apple ID token");
            }
            String fake = JWT.create()
                    .withIssuer(APPLE_ISSUER)
                    .withSubject("test-apple-user")
                    .withClaim("email", "test.user@apple.com")
                    .withIssuedAt(new java.util.Date())
                    .withExpiresAt(new java.util.Date(System.currentTimeMillis() + 3600_000))
                    .sign(jwtAlgorithm());
            return JWT.decode(fake);
        }
        try {
            DecodedJWT decodedHeader = JWT.decode(idToken);
            String keyId = decodedHeader.getKeyId();
            if (keyId == null) {
                throw new JWTVerificationException("Missing key ID in token header");
            }

            String tokenAudience = decodedHeader.getAudience() != null && !decodedHeader.getAudience().isEmpty()
                ? decodedHeader.getAudience().get(0) : "null";
            logger.debug("Apple ID token validation - Expected: {} or {}, Got: {}",
                appleClientId, appleExpoClientId, tokenAudience);

            String expectedAudience = tokenAudience.equals(appleExpoClientId) ? appleExpoClientId : appleClientId;

            RSAPublicKey publicKey = getApplePublicKey(keyId);
            Algorithm algorithm = Algorithm.RSA256(publicKey, null);
            JWTVerifier verifier = JWT.require(algorithm)
                    .withIssuer(APPLE_ISSUER)
                    .withAudience(expectedAudience)
                    .build();
            return verifier.verify(idToken);
        } catch (Exception e) {
            throw new JWTVerificationException("Invalid Apple ID token: " + e.getMessage(), e);
        }
    }

    public DecodedJWT validateFirebaseIdToken(String idToken) throws JWTVerificationException {
        if (firebaseProjectId == null || firebaseProjectId.isBlank()) {
            throw new JWTVerificationException("Firebase project ID not configured");
        }

        String firebaseIssuer = "https://securetoken.google.com/" + firebaseProjectId;

        if (environment != null && environment.acceptsProfiles(Profiles.of("test"))) {
            if (idToken == null || idToken.isBlank()) {
                throw new JWTVerificationException("Invalid Firebase ID token: empty");
            }
            String lower = idToken.toLowerCase();
            if (lower.contains("expired")) {
                throw new JWTVerificationException("Token has expired");
            }
            if (lower.contains("invalid")) {
                throw new JWTVerificationException("Invalid Firebase ID token");
            }
            if (!TEST_FIREBASE_TOKEN.matcher(idToken).matches()) {
                throw new JWTVerificationException("Invalid Firebase ID token");
            }
            String fake = JWT.create()
                    .withIssuer(firebaseIssuer)
                    .withSubject("test-firebase-user")
                    .withClaim("email", "test.user@firebase.test")
                    .withIssuedAt(new java.util.Date())
                    .withExpiresAt(new java.util.Date(System.currentTimeMillis() + 3600_000))
                    .sign(jwtAlgorithm());
            return JWT.decode(fake);
        }

        try {
            DecodedJWT decodedHeader = JWT.decode(idToken);
            String keyId = decodedHeader.getKeyId();
            if (keyId == null) {
                throw new JWTVerificationException("Missing key ID in token header");
            }

            RSAPublicKey publicKey = getFirebasePublicKey(keyId);
            Algorithm algorithm = Algorithm.RSA256(publicKey, null);
            JWTVerifier verifier = JWT.require(algorithm)
                    .withIssuer(firebaseIssuer)
                    .withAudience(firebaseProjectId)
                    .build();
            return verifier.verify(idToken);
        } catch (Exception e) {
            throw new JWTVerificationException("Invalid Firebase ID token: " + e.getMessage(), e);
        }
    }

    public String generateAccessToken(String userId, String provider) {
        return JWT.create()
                .withIssuer("grow-with-freya-gateway")
                .withSubject(userId)
                .withClaim("provider", provider)
                .withClaim("type", "access")
                .withIssuedAt(new java.util.Date())
                .withExpiresAt(new java.util.Date(System.currentTimeMillis() + (jwtExpirationInSeconds * 1000L)))
                .sign(jwtAlgorithm());
    }

    public String generateRefreshToken(String userId) {
        return JWT.create()
                .withIssuer("grow-with-freya-gateway")
                .withSubject(userId)
                .withClaim("type", "refresh")
                .withJWTId(java.util.UUID.randomUUID().toString())
                .withIssuedAt(new java.util.Date())
                .withExpiresAt(new java.util.Date(System.currentTimeMillis() + (refreshExpirationInSeconds * 1000L)))
                .sign(jwtAlgorithm());
    }

    public DecodedJWT validateAccessToken(String token) throws JWTVerificationException {
        DecodedJWT decodedJWT = jwtVerifier().verify(token);
        String tokenType = decodedJWT.getClaim("type").asString();
        if (!"access".equals(tokenType)) {
            throw new JWTVerificationException("Invalid token type");
        }
        return decodedJWT;
    }

    /** A refresh token must be one we signed, unexpired, and of the refresh type, before any session is looked up for it. */
    public DecodedJWT validateRefreshToken(String token) throws JWTVerificationException {
        DecodedJWT decodedJWT = jwtVerifier().verify(token);
        String tokenType = decodedJWT.getClaim("type").asString();
        if (!"refresh".equals(tokenType)) {
            throw new JWTVerificationException("Invalid token type");
        }
        return decodedJWT;
    }

    private RSAPublicKey getGooglePublicKey(String keyId) throws IOException, NoSuchAlgorithmException, InvalidKeySpecException {
        String cacheKey = "google_" + keyId;
        if (publicKeyCache.containsKey(cacheKey)) {
            metricsService.recordCacheHit("public-keys");
            return publicKeyCache.get(cacheKey);
        }
        metricsService.recordCacheMiss("public-keys");
        String response = restTemplate.getForObject(GOOGLE_CERTS_URL, String.class);
        JsonNode keysNode = objectMapper.readTree(response);
        JsonNode keys = keysNode.get("keys");
        for (JsonNode key : keys) {
            if (keyId.equals(key.get("kid").asText())) {
                RSAPublicKey publicKey = buildRSAPublicKey(key);
                publicKeyCache.put(cacheKey, publicKey);
                return publicKey;
            }
        }
        throw new RuntimeException("Public key not found for key ID: " + keyId);
    }

    private RSAPublicKey getApplePublicKey(String keyId) throws IOException, NoSuchAlgorithmException, InvalidKeySpecException {
        String cacheKey = "apple_" + keyId;
        if (publicKeyCache.containsKey(cacheKey)) {
            metricsService.recordCacheHit("public-keys");
            return publicKeyCache.get(cacheKey);
        }
        metricsService.recordCacheMiss("public-keys");
        String response = restTemplate.getForObject(APPLE_KEYS_URL, String.class);
        JsonNode keysNode = objectMapper.readTree(response);
        JsonNode keys = keysNode.get("keys");
        for (JsonNode key : keys) {
            if (keyId.equals(key.get("kid").asText())) {
                RSAPublicKey publicKey = buildRSAPublicKey(key);
                publicKeyCache.put(cacheKey, publicKey);
                return publicKey;
            }
        }
        throw new RuntimeException("Public key not found for key ID: " + keyId);
    }

    private RSAPublicKey getFirebasePublicKey(String keyId) throws IOException, java.security.cert.CertificateException {
        String cacheKey = "firebase_" + keyId;
        if (publicKeyCache.containsKey(cacheKey)) {
            metricsService.recordCacheHit("public-keys");
            return publicKeyCache.get(cacheKey);
        }
        metricsService.recordCacheMiss("public-keys");
        String response = restTemplate.getForObject(FIREBASE_KEYS_URL, String.class);
        JsonNode keysNode = objectMapper.readTree(response);
        if (keysNode.has(keyId)) {
            String certPem = keysNode.get(keyId).asText();
            RSAPublicKey publicKey = extractPublicKeyFromX509(certPem);
            publicKeyCache.put(cacheKey, publicKey);
            return publicKey;
        }
        throw new RuntimeException("Firebase public key not found for key ID: " + keyId);
    }

    private RSAPublicKey extractPublicKeyFromX509(String certPem) throws java.security.cert.CertificateException {
        String cleanCert = certPem
                .replace("-----BEGIN CERTIFICATE-----", "")
                .replace("-----END CERTIFICATE-----", "")
                .replaceAll("\\s+", "");
        byte[] certBytes = Base64.getDecoder().decode(cleanCert);
        java.security.cert.CertificateFactory cf = java.security.cert.CertificateFactory.getInstance("X.509");
        java.security.cert.X509Certificate cert = (java.security.cert.X509Certificate)
                cf.generateCertificate(new java.io.ByteArrayInputStream(certBytes));
        return (RSAPublicKey) cert.getPublicKey();
    }

    private RSAPublicKey buildRSAPublicKey(JsonNode key) throws NoSuchAlgorithmException, InvalidKeySpecException {
        String nStr = key.get("n").asText();
        String eStr = key.get("e").asText();
        byte[] nBytes = Base64.getUrlDecoder().decode(nStr);
        byte[] eBytes = Base64.getUrlDecoder().decode(eStr);
        BigInteger modulus = new BigInteger(1, nBytes);
        BigInteger exponent = new BigInteger(1, eBytes);
        RSAPublicKeySpec spec = new RSAPublicKeySpec(modulus, exponent);
        KeyFactory factory = KeyFactory.getInstance("RSA");
        return (RSAPublicKey) factory.generatePublic(spec);
    }

    public int getJwtExpirationInSeconds() {
        return jwtExpirationInSeconds;
    }

    public int getRefreshExpirationInSeconds() {
        return refreshExpirationInSeconds;
    }
}
