package com.app.model;

import com.google.cloud.firestore.encoding.CustomClassMapper;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class ActiveFlagFirestoreMappingTest {

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void aSessionIsStoredUnderTheNameTheActiveSessionQueriesAskFor(boolean active) {
        UserSession session = new UserSession("s", "u", "hash", "device");
        session.setActive(active);

        Map<String, Object> stored = stored(session);

        assertEquals(active, stored.get("isActive"), "stored " + stored.keySet());
        assertFalse(stored.containsKey("active"), "stored a second, unprefixed copy");
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void aUserIsStoredUnderTheNameTheActiveUserQueriesAskFor(boolean active) {
        User user = new User("u", "google", "p");
        user.setActive(active);

        Map<String, Object> stored = stored(user);

        assertEquals(active, stored.get("isActive"), "stored " + stored.keySet());
        assertFalse(stored.containsKey("active"), "stored a second, unprefixed copy");
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void readsBackTheFlagARevocationOrDeactivationWrote(boolean active) {
        UserSession session = CustomClassMapper.convertToCustomClass(
                Map.of("id", "s", "isActive", active), UserSession.class, null);
        User user = CustomClassMapper.convertToCustomClass(
                Map.of("id", "u", "isActive", active), User.class, null);

        assertEquals(active, session.isActive());
        assertEquals(active, session.isValid());
        assertEquals(active, user.isActive());
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> stored(Object model) {
        return (Map<String, Object>) CustomClassMapper.serialize(model);
    }
}
