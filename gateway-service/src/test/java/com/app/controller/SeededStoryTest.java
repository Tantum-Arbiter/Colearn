package com.app.controller;

import com.app.model.Story;
import com.app.testsupport.ContractFixtures;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SeededStoryTest {

    private static final ObjectMapper MAPPER = new ObjectMapper().findAndRegisterModules();

    @Test
    void keepsWhatEachPageAsksTheChildToDo() {
        Map<String, Object> seeded = Map.of("id", "s", "title", "T", "isAvailable", true, "tag", "left over",
                "pages", List.of(Map.of("id", "p3", "pageNumber", 3, "interactionType", "music_challenge",
                        "musicChallenge", Map.of("enabled", true, "instrumentId", "flute",
                                "requiredSequence", List.of("C", "D"), "allowSkip", false))));

        Story story = TestAdminController.storyFrom(seeded);

        assertEquals(true, story.isAvailable());
        assertEquals("music_challenge", story.getPages().get(0).getInteractionType());
        assertEquals("flute", story.getPages().get(0).getMusicChallenge().getInstrumentId());
        assertEquals(List.of("C", "D"), story.getPages().get(0).getMusicChallenge().getRequiredSequence());
    }

    static List<String> stories() {
        return ContractFixtures.stories();
    }

    @ParameterizedTest
    @MethodSource("stories")
    void seedsTheSameStoryTheGatewayReads(String fixture) throws Exception {
        JsonNode source = ContractFixtures.json(fixture);

        Story seeded = TestAdminController.storyFrom(MAPPER.convertValue(source, new TypeReference<>() { }));

        Story read = MAPPER.readValue(ContractFixtures.read(fixture), Story.class);
        read.setCreatedAt(seeded.getCreatedAt());
        read.setUpdatedAt(seeded.getUpdatedAt());
        assertEquals(MAPPER.writeValueAsString(read), MAPPER.writeValueAsString(seeded));
    }
}
