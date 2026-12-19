-- V13 — Geography game high-score tracking
CREATE TABLE geography_scores (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode VARCHAR(32) NOT NULL,            -- NAME_THIS | FIND_THIS
    region VARCHAR(32) NOT NULL,          -- WORLD | EUROPE | ASIA | AFRICA | AMERICAS | OCEANIA
    view_mode VARCHAR(16) NOT NULL,       -- FLAT | GLOBE
    correct_count INT NOT NULL,
    total_count INT NOT NULL,
    duration_seconds INT NOT NULL,
    played_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_geo_scores_user ON geography_scores(user_id, played_at DESC);
CREATE INDEX idx_geo_scores_user_mode ON geography_scores(user_id, mode, region);
