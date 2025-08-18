// Utility functions for data processing
import React from "react";
import lodash from "lodash";

/**
 * Formats a user name for display
 * @param {string} firstName - User's first name
 * @param {string} lastName - User's last name
 * @returns {string} Formatted full name
 */
function formatUserName(firstName, lastName) {
  if (!firstName || !lastName) {
    throw new Error("Both first and last names are required");
  }
  return `${firstName} ${lastName}`;
}

/**
 * Calculates the average of an array of numbers
 * @param {number[]} numbers - Array of numbers
 * @returns {number} Average value
 */
function calculateAverage(numbers) {
  if (!Array.isArray(numbers) || numbers.length === 0) {
    return 0;
  }

  const sum = numbers.reduce((acc, num) => acc + num, 0);
  return sum / numbers.length;
}

/**
 * Async function to fetch user data
 * @param {number} userId - User ID to fetch
 * @returns {Promise<Object>} User data object
 */
async function fetchUserData(userId) {
  try {
    const response = await fetch(`/api/users/${userId}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error("Failed to fetch user data:", error);
    throw error;
  }
}

/**
 * Complex function with high cyclomatic complexity
 * @param {Object} data - Input data object
 * @returns {Object} Processed data
 */
function complexDataProcessor(data) {
  if (!data) return null;

  if (data.type === "user") {
    if (data.active) {
      if (data.premium) {
        if (data.verified) {
          return { status: "premium-verified", priority: 1 };
        } else {
          return { status: "premium-unverified", priority: 2 };
        }
      } else {
        if (data.verified) {
          return { status: "basic-verified", priority: 3 };
        } else {
          return { status: "basic-unverified", priority: 4 };
        }
      }
    } else {
      return { status: "inactive", priority: 5 };
    }
  } else if (data.type === "admin") {
    if (data.superAdmin) {
      return { status: "super-admin", priority: 0 };
    } else {
      return { status: "admin", priority: 1 };
    }
  } else {
    return { status: "unknown", priority: 6 };
  }
}

// Dynamic import for code splitting
async function loadDynamicModule() {
  const module = await import("./dynamic-import");
  return module.default;
}

class DataManager {
  constructor(config) {
    this.config = config;
    this.cache = new Map();
  }

  /**
   * Processes data with caching
   * @param {string} key - Cache key
   * @param {any} data - Data to process
   * @returns {any} Processed data
   */
  processWithCache(key, data) {
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }

    const processed = this.processData(data);
    this.cache.set(key, processed);
    return processed;
  }

  processData(data) {
    // Complex processing logic
    return data;
  }
}

export {
  formatUserName,
  calculateAverage,
  fetchUserData,
  complexDataProcessor,
  DataManager,
};
