"""
Data processing utilities for analytics and machine learning.

This module provides functions for data cleaning, transformation,
and analysis operations commonly used in data science workflows.
"""

import logging
import asyncio
from typing import List, Dict, Optional, Union, Any
from dataclasses import dataclass
from datetime import datetime
import json

logger = logging.getLogger(__name__)

@dataclass
class DataPoint:
    """Represents a single data point with metadata."""
    id: str
    value: Union[int, float, str]
    timestamp: datetime
    metadata: Dict[str, Any]

@dataclass
class ProcessingResult:
    """Result of data processing operation."""
    success: bool
    processed_count: int
    errors: List[str]
    data: List[DataPoint]

class DataValidator:
    """Validates data according to predefined rules."""
    
    def __init__(self, rules: Dict[str, Any]):
        self.rules = rules
        self.validation_errors = []
    
    def validate_data_point(self, data_point: DataPoint) -> bool:
        """
        Validate a single data point against rules.
        
        Args:
            data_point: The data point to validate
            
        Returns:
            bool: True if valid, False otherwise
        """
        try:
            # Check required fields
            if not data_point.id:
                self.validation_errors.append("Missing required field: id")
                return False
            
            # Check value type and range
            if isinstance(data_point.value, (int, float)):
                min_val = self.rules.get('min_value', float('-inf'))
                max_val = self.rules.get('max_value', float('inf'))
                
                if not (min_val <= data_point.value <= max_val):
                    self.validation_errors.append(
                        f"Value {data_point.value} out of range [{min_val}, {max_val}]"
                    )
                    return False
            
            # Check timestamp
            if not isinstance(data_point.timestamp, datetime):
                self.validation_errors.append("Invalid timestamp format")
                return False
            
            return True
            
        except Exception as e:
            self.validation_errors.append(f"Validation error: {str(e)}")
            return False
    
    def get_validation_errors(self) -> List[str]:
        """Get list of validation errors."""
        return self.validation_errors.copy()

class DataProcessor:
    """Main data processing class with various transformation methods."""
    
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.validator = DataValidator(config.get('validation_rules', {}))
        self.processed_count = 0
        self.error_count = 0
    
    async def process_batch(self, data_points: List[DataPoint]) -> ProcessingResult:
        """
        Process a batch of data points asynchronously.
        
        Args:
            data_points: List of data points to process
            
        Returns:
            ProcessingResult: Result of the processing operation
        """
        processed_data = []
        errors = []
        
        try:
            # Process data points concurrently
            tasks = [self._process_single_point(dp) for dp in data_points]
            results = await asyncio.gather(*tasks, return_exceptions=True)
            
            for i, result in enumerate(results):
                if isinstance(result, Exception):
                    errors.append(f"Error processing point {i}: {str(result)}")
                    self.error_count += 1
                elif result is not None:
                    processed_data.append(result)
                    self.processed_count += 1
            
            logger.info(f"Processed {len(processed_data)} data points successfully")
            
            return ProcessingResult(
                success=len(errors) == 0,
                processed_count=len(processed_data),
                errors=errors,
                data=processed_data
            )
            
        except Exception as e:
            logger.error(f"Batch processing failed: {str(e)}")
            return ProcessingResult(
                success=False,
                processed_count=0,
                errors=[str(e)],
                data=[]
            )
    
    async def _process_single_point(self, data_point: DataPoint) -> Optional[DataPoint]:
        """
        Process a single data point with validation and transformation.
        
        Args:
            data_point: The data point to process
            
        Returns:
            Optional[DataPoint]: Processed data point or None if invalid
        """
        # Validate data point
        if not self.validator.validate_data_point(data_point):
            return None
        
        # Apply transformations based on configuration
        transformed_value = await self._apply_transformations(data_point.value)
        
        # Create processed data point
        processed_point = DataPoint(
            id=data_point.id,
            value=transformed_value,
            timestamp=data_point.timestamp,
            metadata={
                **data_point.metadata,
                'processed_at': datetime.now(),
                'processor_version': self.config.get('version', '1.0.0')
            }
        )
        
        return processed_point
    
    async def _apply_transformations(self, value: Union[int, float, str]) -> Union[int, float, str]:
        """Apply configured transformations to a value."""
        if isinstance(value, str):
            # String transformations
            if self.config.get('lowercase', False):
                value = value.lower()
            if self.config.get('strip_whitespace', True):
                value = value.strip()
        
        elif isinstance(value, (int, float)):
            # Numeric transformations
            if self.config.get('normalize', False):
                min_val = self.config.get('min_value', 0)
                max_val = self.config.get('max_value', 100)
                value = (value - min_val) / (max_val - min_val)
            
            if self.config.get('round_decimals'):
                value = round(value, self.config['round_decimals'])
        
        return value
    
    def calculate_statistics(self, data_points: List[DataPoint]) -> Dict[str, Any]:
        """
        Calculate basic statistics for numeric data points.
        
        Args:
            data_points: List of data points to analyze
            
        Returns:
            Dict[str, Any]: Dictionary containing statistics
        """
        numeric_values = [
            dp.value for dp in data_points 
            if isinstance(dp.value, (int, float))
        ]
        
        if not numeric_values:
            return {'error': 'No numeric values found'}
        
        stats = {
            'count': len(numeric_values),
            'min': min(numeric_values),
            'max': max(numeric_values),
            'mean': sum(numeric_values) / len(numeric_values),
            'sum': sum(numeric_values)
        }
        
        # Calculate median
        sorted_values = sorted(numeric_values)
        n = len(sorted_values)
        if n % 2 == 0:
            stats['median'] = (sorted_values[n//2 - 1] + sorted_values[n//2]) / 2
        else:
            stats['median'] = sorted_values[n//2]
        
        return stats
    
    def export_to_json(self, data_points: List[DataPoint], filename: str) -> bool:
        """
        Export data points to JSON file.
        
        Args:
            data_points: Data points to export
            filename: Output filename
            
        Returns:
            bool: True if successful, False otherwise
        """
        try:
            # Convert data points to serializable format
            serializable_data = []
            for dp in data_points:
                serializable_data.append({
                    'id': dp.id,
                    'value': dp.value,
                    'timestamp': dp.timestamp.isoformat(),
                    'metadata': dp.metadata
                })
            
            with open(filename, 'w') as f:
                json.dump(serializable_data, f, indent=2)
            
            logger.info(f"Exported {len(data_points)} data points to {filename}")
            return True
            
        except Exception as e:
            logger.error(f"Export failed: {str(e)}")
            return False
    
    def get_processing_stats(self) -> Dict[str, int]:
        """Get processing statistics."""
        return {
            'processed_count': self.processed_count,
            'error_count': self.error_count,
            'success_rate': (
                self.processed_count / (self.processed_count + self.error_count)
                if (self.processed_count + self.error_count) > 0 else 0
            )
        }

# Utility functions
def create_sample_data(count: int = 10) -> List[DataPoint]:
    """Create sample data points for testing."""
    import random
    
    data_points = []
    for i in range(count):
        data_point = DataPoint(
            id=f"dp_{i:03d}",
            value=random.uniform(0, 100),
            timestamp=datetime.now(),
            metadata={
                'source': 'sample_generator',
                'category': random.choice(['A', 'B', 'C']),
                'priority': random.randint(1, 5)
            }
        )
        data_points.append(data_point)
    
    return data_points

def load_config_from_file(config_path: str) -> Dict[str, Any]:
    """Load configuration from JSON file."""
    try:
        with open(config_path, 'r') as f:
            return json.load(f)
    except Exception as e:
        logger.error(f"Failed to load config from {config_path}: {str(e)}")
        return {}

# Example usage
if __name__ == "__main__":
    # Configure logging
    logging.basicConfig(level=logging.INFO)
    
    # Create sample configuration
    config = {
        'validation_rules': {
            'min_value': 0,
            'max_value': 100
        },
        'normalize': True,
        'round_decimals': 2,
        'version': '1.0.0'
    }
    
    # Create processor and sample data
    processor = DataProcessor(config)
    sample_data = create_sample_data(5)
    
    # Process data
    async def main():
        result = await processor.process_batch(sample_data)
        print(f"Processing result: {result}")
        
        stats = processor.calculate_statistics(result.data)
        print(f"Statistics: {stats}")
    
    # Run the example
    asyncio.run(main())
