CREATE TABLE language_votes (
  language TEXT NOT NULL,
  voter TEXT NOT NULL,
  PRIMARY KEY (language, voter)
);
