ALTER TABLE community_stream_status ADD COLUMN event_presence INTEGER NOT NULL DEFAULT 0;
ALTER TABLE community_stream_status ADD COLUMN disconnected INTEGER NOT NULL DEFAULT 0;
