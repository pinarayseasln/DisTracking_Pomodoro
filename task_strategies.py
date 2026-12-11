"""Strategy and Factory Patterns for focus-reset task recommendations."""

import random
from abc import ABC, abstractmethod

from task_library import TASKS


class TaskRecommendationStrategy(ABC):
    category_id = None

    @abstractmethod
    def recommend(self, max_duration=5, exclude_ids=None):
        """Pick a task from this strategy's own category."""


class CategoryStrategy(TaskRecommendationStrategy):
    def __init__(self, category_id):
        self.category_id = category_id

    def recommend(self, max_duration=5, exclude_ids=None):
        exclude_ids = set(exclude_ids or [])
        category_tasks = [task for task in TASKS if task["category"] == self.category_id]
        duration_matches = [
           task for task in category_tasks
           if task["duration"] <= max_duration
        ]

        # Prefer playable tasks when a category has interactive games.
        playable_matches = [
            task for task in duration_matches
            if task.get("game_type")
        ]

        candidates = playable_matches or duration_matches
        if not candidates:
            return None
        fresh_candidates = [task for task in candidates if task["id"] not in exclude_ids]
        return random.choice(fresh_candidates or candidates)


class PhysicalResetStrategy(CategoryStrategy):
    def __init__(self):
        super().__init__("physical_reset")


class MindfulnessStrategy(CategoryStrategy):
    def __init__(self):
        super().__init__("mindfulness_relaxation")


class SensoryResetStrategy(CategoryStrategy):
    def __init__(self):
        super().__init__("sensory_reset")


class CreativeBreakStrategy(CategoryStrategy):
    def __init__(self):
        super().__init__("creative_breaks")


class CognitiveGameStrategy(CategoryStrategy):
    def __init__(self):
        super().__init__("cognitive_mini_games")


class TaskRecommendationStrategyFactory:
    """Create the strategy that matches a user's selected focus state."""

    STRATEGIES = {
        "mentally_tired": MindfulnessStrategy,
        "anxious": MindfulnessStrategy,
        "distracted": SensoryResetStrategy,
        "need_movement": PhysicalResetStrategy,
        "creative_break": CreativeBreakStrategy,
        "brain_game": CognitiveGameStrategy,
    }

    @classmethod
    def create(cls, need):
        strategy_type = cls.STRATEGIES.get(need)
        if strategy_type is None:
            return None
        return strategy_type()


class TaskRecommendationContext:
    """Execute a task recommendation strategy selected by the caller."""

    def __init__(self, strategy):
        self.strategy = strategy

    def recommend(self, max_duration=5, exclude_ids=None):
        return self.strategy.recommend(max_duration=max_duration, exclude_ids=exclude_ids)
