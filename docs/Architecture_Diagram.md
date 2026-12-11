# DisTracking – Architecture Diagrams

## Architecture Overview

DisTracking follows a **Layered Monolithic Architecture** built with Flask. The application separates presentation, routing, business logic, and data access responsibilities within one Flask application.

The diagrams below use a C4-style view to show the system boundary, users, external systems, and the main runtime containers. They describe the current architecture; they do not imply that the application is split into independently deployed microservices.

## 1. C4 Level 1 – System Context

This view shows DisTracking as one software system, the person using it, and the external systems it interacts with.

```mermaid
flowchart TB
    USER["Person: DisTracking User\nUses focus timer, tasks, rewards, and city features"]
    SYSTEM["Software System: DisTracking\nProductivity and gamified city-building web application"]
    GOOGLE["External System: Google Identity / OAuth\nAuthenticates users"]
    SUPABASE["External System: Supabase\nMusic-related data and storage"]

    USER -->|Uses through a web browser| SYSTEM
    SYSTEM <-->|OAuth authentication flow| GOOGLE
    SYSTEM -->|Reads music-related data and accesses music storage| SUPABASE
```

### Context relationships

- The user interacts with DisTracking through a web browser.
- DisTracking integrates with Google OAuth for authentication.
- The music module accesses Supabase for music-related data and storage.

## 2. C4 Level 2 – Container Diagram

This view decomposes the DisTracking software system into its main runtime and data containers. The Flask application is a single application container organized internally into layers.

```mermaid
flowchart TB
    USER["Person: DisTracking User"]
    BROWSER["Container: Web Browser\nHTML templates, CSS, JavaScript"]
    FLASK["Container: Flask Web Application\nPython / Flask\nRoutes, models, business logic, Strategy and Factory, selected UserRepository"]
    SQLITE[("Container: SQLite Database\nApplication and user data")]
    SUPABASE[("External Container: Supabase\nMusic-related data and storage")]
    GOOGLE["External System: Google OAuth\nIdentity provider"]

    USER -->|Uses| BROWSER
    BROWSER <-->|HTTP requests and responses| FLASK
    FLASK <-->|Reads and writes application data| SQLITE
    FLASK <-->|Music-related data and storage access| SUPABASE
    FLASK <-->|OAuth authentication| GOOGLE
```

### Container responsibilities

| Container / system | Responsibility |
|---|---|
| Web Browser | Renders the interface and runs client-side JavaScript. |
| Flask Web Application | Handles HTTP requests, application routes, business operations, and integrations. |
| SQLite Database | Stores application data. |
| Supabase | Provides music-related data and storage access. |
| Google OAuth | Provides external authentication. |

## 3. Internal Layered Architecture

The following view preserves the existing implementation detail of the layered monolith.

```mermaid
flowchart TB
    USER["User"]

    subgraph FRONTEND["Presentation Layer"]
        HTML["HTML Templates"]
        CSS["CSS Styles"]
        JS["JavaScript Modules"]
    end

    subgraph BACKEND["Single Flask Application"]
        APP["app.py"]

        subgraph ROUTES["Route / Controller Layer"]
            BP["Flask Blueprints"]
            AUTH["Authentication Routes"]
            TASK["Task Routes"]
            POMO["Pomodoro Routes"]
            CITY["City Routes"]
            OTHER["Other API Routes"]
        end

        subgraph LOGIC["Business Logic Layer"]
            MODELS["Models"]
            STRATEGY["Strategy Pattern"]
            FACTORY["TaskRecommendationStrategyFactory"]
            CONTEXT["TaskRecommendationContext"]
            REPO["UserRepository"]
        end

        DB_LAYER["Database Connection Layer"]
    end

    SQLITE[("SQLite Database")]
    SUPABASE[("Supabase Storage / Database")]
    GOOGLE["Google OAuth"]

    USER --> FRONTEND
    HTML --> APP
    JS --> BP
    APP --> BP

    BP --> AUTH
    BP --> TASK
    BP --> POMO
    BP --> CITY
    BP --> OTHER

    TASK --> FACTORY
    FACTORY --> STRATEGY
    TASK --> CONTEXT
    CONTEXT --> STRATEGY

    BP --> MODELS
    MODELS --> REPO
    MODELS --> DB_LAYER
    REPO --> DB_LAYER
    DB_LAYER --> SQLITE

    AUTH <--> GOOGLE
    OTHER --> SUPABASE
    OTHER --> DB_LAYER
```

## Architecture Components

### Presentation Layer
- HTML templates provide the application interface.
- CSS defines the visual design.
- JavaScript modules handle user interactions and communicate with Flask endpoints.

### Route / Controller Layer
- Flask Blueprints organize application endpoints.
- Routes receive requests, validate input, and coordinate application operations.

### Business Logic Layer
- Models implement application operations such as Pomodoro sessions, tasks, city management, achievements, and market operations.
- Strategy and Factory Patterns manage task recommendations.
- `UserRepository` encapsulates selected user-related database queries.

### Data Layer
- SQLite stores application data.
- Supabase is used by the music module for external music-related data and storage access.

### External Integration
- Google OAuth provides external authentication integration.

## Architectural Limitations and Notes

- DisTracking is currently a **single Flask application**, not a set of independently deployed services.
- The Repository pattern is used selectively. Data access is not fully centralized: some models and routes communicate directly with SQLite, while selected user-related operations use `UserRepository.
- The diagrams describe logical and runtime responsibilities; they do not claim that every internal layer is a separate deployable container.
