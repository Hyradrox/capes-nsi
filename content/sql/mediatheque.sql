-- Base d'exercices « médiathèque » (données d'exemple).
CREATE TABLE Auteur (
    id_auteur INTEGER PRIMARY KEY,
    nom TEXT NOT NULL,
    prenom TEXT NOT NULL,
    naissance INTEGER
);

CREATE TABLE Livre (
    isbn TEXT PRIMARY KEY,
    titre TEXT NOT NULL,
    annee INTEGER,
    genre TEXT NOT NULL,
    id_auteur INTEGER NOT NULL REFERENCES Auteur(id_auteur)
);

CREATE TABLE Adherent (
    id_adh INTEGER PRIMARY KEY,
    nom TEXT NOT NULL,
    prenom TEXT NOT NULL,
    ville TEXT NOT NULL
);

CREATE TABLE Emprunt (
    id_emprunt INTEGER PRIMARY KEY,
    isbn TEXT NOT NULL REFERENCES Livre(isbn),
    id_adh INTEGER NOT NULL REFERENCES Adherent(id_adh),
    date_emprunt TEXT NOT NULL,
    date_retour TEXT
);

INSERT INTO Auteur VALUES
    (1, 'Hugo', 'Victor', 1802),
    (2, 'Sand', 'George', 1804),
    (3, 'Verne', 'Jules', 1828),
    (4, 'Camus', 'Albert', 1913),
    (5, 'de Beauvoir', 'Simone', 1908),
    (6, 'Duras', 'Marguerite', 1914),
    (7, 'Lovelace', 'Ada', 1815);

INSERT INTO Livre VALUES
    ('978-01', 'Notre-Dame de Paris', 1831, 'roman', 1),
    ('978-02', 'Les Misérables', 1862, 'roman', 1),
    ('978-03', 'La Mare au diable', 1846, 'roman', 2),
    ('978-04', 'Vingt mille lieues sous les mers', 1870, 'aventure', 3),
    ('978-05', 'Le Tour du monde en quatre-vingts jours', 1872, 'aventure', 3),
    ('978-06', 'L''Étranger', 1942, 'roman', 4),
    ('978-07', 'La Peste', 1947, 'roman', 4),
    ('978-08', 'Le Deuxième Sexe', 1949, 'essai', 5),
    ('978-09', 'L''Amant', 1984, 'roman', 6);

INSERT INTO Adherent VALUES
    (1, 'Martin', 'Alice', 'Limoges'),
    (2, 'Bernard', 'Hugo', 'Limoges'),
    (3, 'Petit', 'Chloé', 'Brive'),
    (4, 'Robert', 'Yanis', 'Tulle'),
    (5, 'Durand', 'Inès', 'Limoges'),
    (6, 'Moreau', 'Léo', 'Guéret');

INSERT INTO Emprunt VALUES
    (1, '978-02', 1, '2026-09-03', '2026-09-20'),
    (2, '978-04', 1, '2026-09-21', '2026-10-05'),
    (3, '978-06', 2, '2026-09-10', '2026-09-30'),
    (4, '978-02', 3, '2026-10-01', NULL),
    (5, '978-07', 1, '2026-10-06', NULL),
    (6, '978-05', 4, '2026-10-12', '2026-10-25'),
    (7, '978-04', 5, '2026-10-15', '2026-11-02'),
    (8, '978-08', 5, '2026-11-03', NULL),
    (9, '978-01', 2, '2026-11-05', '2026-11-20'),
    (10, '978-06', 5, '2026-11-21', NULL);
