# Game Room - Carte de fidélité

## Supabase
1. supabase.com > New project.
2. SQL Editor > coller tout `schema.sql` > Run (une seule fois).
3. Authentication > réglages de la connexion Email : désactiver **Confirm email** (obligatoire).
4. Copier Project URL et la clé **publishable (anon)** dans `config.js`.

## GitHub Pages
1. Nouveau repository > uploader les fichiers (pas le zip).
2. Settings > Pages > Deploy from a branch > main / root.

## Compte employé
Créer un compte normal sur le site, puis dans SQL Editor (avec son numéro) :

    insert into staff select id from clients where tel='12345678';

Recharger la page : le bouton "Employé" apparaît.

## Limites
Le téléphone n'est pas vérifié par SMS. Mot de passe oublié : à réinitialiser depuis le tableau de bord Supabase.
