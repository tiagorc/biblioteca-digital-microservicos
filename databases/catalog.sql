CREATE TABLE IF NOT EXISTS books (
  id SERIAL PRIMARY KEY,
  title VARCHAR(240) NOT NULL,
  author VARCHAR(180) NOT NULL,
  category VARCHAR(120) NOT NULL,
  synopsis TEXT,
  digital_file VARCHAR(255),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO books (title, author, category, synopsis) VALUES
  ('Clean Architecture', 'Robert C. Martin', 'Tecnologia', 'Arquitetura de software com foco em regras de negocio e independencia de frameworks.'),
  ('O Codigo Limpo', 'Robert C. Martin', 'Tecnologia', 'Principios, padroes e boas praticas para codigo legivel e sustentavel.'),
  ('Dom Casmurro', 'Machado de Assis', 'Literatura', 'Um dos maiores romances da literatura brasileira.');
