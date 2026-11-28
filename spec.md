# Engineering Improv — Prototype Specification

## Purpose

Create a simple, static website for hosting Engineering Improv. The host opens it on a laptop and shares the screen with the audience. This is a functional prototype; polished design and animations are out of scope.

## Technical requirements

- Deployable to GitHub Pages, including a repository subpath; use relative asset paths.
- Plain HTML, CSS and JavaScript, with no server, database, registration, build tool or external dependencies.
- All game content is stored in HTML and available offline once the page is loaded.
- Document local preview in README: `python3 -m http.server 8000`, then open `http://localhost:8000/`.

## Screens

Provide navigation among four screens without reloading the page:

1. **Rules:** Explain that players work together on a prompt and share their answers. D8 selects one of eight actions; D20 selects one of twenty topics. Include a Start Game button.
2. **Game:** A Roll Dice button selects and displays an action first, then a topic. Keep both results visible until the next roll. Each face has an equal probability; repeats are allowed. Text output is sufficient.
3. **About me:** Placeholders for the host's name, photo and short introduction.
4. **Contacts:** Placeholders for links and QR-code images; no QR generation is required.

## D20 topics

1. Caching
2. Message queues
3. APIs
4. Microservices
5. Monoliths
6. Technical debt
7. Race conditions
8. Request retries
9. Idempotency
10. Transactions
11. Load balancing
12. Replication
13. Asynchronous processing
14. Backups
15. API versioning
16. Authorization
17. Authentication
18. Timeouts
19. Logging
20. Requirements

## D8 actions

1. **Explain without the term:** Explain the idea without using its name or related words.
2. **Find an everyday analogy:** Describe a similar situation outside IT.
3. **Create a dating profile:** Write one or two sentences from the topic's perspective.
4. **Write a review:** Imagine a review by a user or developer.
5. **Name a movie:** Invent a movie title inspired by the topic.
6. **Назови по-дворовому:** Describe the concept in simple, informal language, as if you were explaining it to your friends on the street..
7. **Explain it to a five-year-old:** Make the idea understandable to a child.
8. **Invent a superpower with a drawback:** Describe an ability associated with the topic and its limitation.

## Presentation and acceptance

Use standard HTML elements and minimal CSS. Make roll results large enough to read on a projected screen. Verify navigation, the order of results, persistence until the next roll, valid values, local preview and GitHub Pages compatibility.
