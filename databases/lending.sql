CREATE TABLE IF NOT EXISTS loans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  book_id INTEGER NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  borrowed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_at TIMESTAMP NOT NULL,
  returned_at TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS unique_active_loan
  ON loans (user_id, book_id)
  WHERE status = 'active';
