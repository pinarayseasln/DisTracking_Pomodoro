# DisTracking – Strategy Pattern UML Diagram

```mermaid
classDiagram
    class TaskRecommendationStrategy {
        <<abstract>>
        +recommend(max_duration, exclude_ids)
    }

    class CategoryStrategy {
        +category_id
        +recommend(max_duration, exclude_ids)
    }

    class PhysicalResetStrategy
    class MindfulnessStrategy
    class SensoryResetStrategy
    class CreativeBreakStrategy
    class CognitiveGameStrategy

    class TaskRecommendationStrategyFactory {
        +STRATEGIES
        +create(need)
    }

    class TaskRecommendationContext {
        +strategy
        +recommend(max_duration, exclude_ids)
    }

    TaskRecommendationStrategy <|-- CategoryStrategy
    CategoryStrategy <|-- PhysicalResetStrategy
    CategoryStrategy <|-- MindfulnessStrategy
    CategoryStrategy <|-- SensoryResetStrategy
    CategoryStrategy <|-- CreativeBreakStrategy
    CategoryStrategy <|-- CognitiveGameStrategy

    TaskRecommendationStrategyFactory ..> TaskRecommendationStrategy : creates
    TaskRecommendationContext o--> TaskRecommendationStrategy : uses
```