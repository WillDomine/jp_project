CREATE TABLE flash_card_decks (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description VARCHAR(500),
  is_public BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX flash_card_decks_user_id_idx ON flash_card_decks (user_id);
CREATE INDEX flash_card_decks_public_idx ON flash_card_decks (created_at) WHERE is_public;

CREATE TABLE flash_cards (
  id VARCHAR(255) PRIMARY KEY,
  deck_id VARCHAR(255) NOT NULL REFERENCES flash_card_decks(id) ON DELETE CASCADE,
  front VARCHAR(500) NOT NULL,
  back VARCHAR(500) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX flash_cards_deck_id_idx ON flash_cards (deck_id);

CREATE TRIGGER flash_card_decks_updated BEFORE UPDATE ON flash_card_decks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER flash_cards_updated BEFORE UPDATE ON flash_cards
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();