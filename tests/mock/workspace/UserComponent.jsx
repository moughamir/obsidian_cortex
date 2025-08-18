// React component for user management
import React, { useState, useEffect, useCallback } from "react";
import PropTypes from "prop-types";

/**
 * UserComponent - A comprehensive React component for user management
 * @param {Object} props - Component props
 * @param {number} props.userId - ID of the user to display
 * @param {Function} props.onUserUpdate - Callback when user is updated
 * @param {boolean} props.editable - Whether the component is editable
 */
const UserComponent = ({ userId, onUserUpdate, editable = false }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "user",
  });

  // Fetch user data on component mount or userId change
  useEffect(() => {
    if (userId) {
      fetchUserData();
    }
  }, [userId]);

  /**
   * Fetch user data from API
   */
  const fetchUserData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/users/${userId}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch user: ${response.status}`);
      }

      const userData = await response.json();
      setUser(userData);
      setFormData({
        name: userData.name || "",
        email: userData.email || "",
        role: userData.role || "user",
      });
    } catch (err) {
      setError(err.message);
      console.error("Error fetching user data:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  /**
   * Handle form input changes
   */
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  /**
   * Handle form submission
   */
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      const response = await fetch(`/api/users/${userId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error(`Failed to update user: ${response.status}`);
      }

      const updatedUser = await response.json();
      setUser(updatedUser);
      setEditing(false);

      if (onUserUpdate) {
        onUserUpdate(updatedUser);
      }
    } catch (err) {
      setError(err.message);
      console.error("Error updating user:", err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handle edit mode toggle
   */
  const handleEditToggle = () => {
    if (editing) {
      // Reset form data when canceling edit
      setFormData({
        name: user?.name || "",
        email: user?.email || "",
        role: user?.role || "user",
      });
    }
    setEditing(!editing);
  };

  /**
   * Handle user deletion
   */
  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this user?")) {
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(`/api/users/${userId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(`Failed to delete user: ${response.status}`);
      }

      if (onUserUpdate) {
        onUserUpdate(null); // Indicate user was deleted
      }
    } catch (err) {
      setError(err.message);
      console.error("Error deleting user:", err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Render loading state
   */
  if (loading) {
    return (
      <div className="user-component loading">
        <div className="spinner"></div>
        <p>Loading user data...</p>
      </div>
    );
  }

  /**
   * Render error state
   */
  if (error) {
    return (
      <div className="user-component error">
        <div className="error-message">
          <h3>Error</h3>
          <p>{error}</p>
          <button onClick={fetchUserData} className="retry-button">
            Retry
          </button>
        </div>
      </div>
    );
  }

  /**
   * Render empty state
   */
  if (!user) {
    return (
      <div className="user-component empty">
        <p>No user data available</p>
      </div>
    );
  }

  /**
   * Render edit form
   */
  if (editing) {
    return (
      <div className="user-component editing">
        <h2>Edit User</h2>
        <form onSubmit={handleSubmit} className="user-form">
          <div className="form-group">
            <label htmlFor="name">Name:</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email:</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="role">Role:</label>
            <select
              id="role"
              name="role"
              value={formData.role}
              onChange={handleInputChange}
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
              <option value="moderator">Moderator</option>
            </select>
          </div>

          <div className="form-actions">
            <button type="submit" className="save-button" disabled={loading}>
              {loading ? "Saving..." : "Save Changes"}
            </button>
            <button
              type="button"
              onClick={handleEditToggle}
              className="cancel-button"
              disabled={loading}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    );
  }

  /**
   * Render user display
   */
  return (
    <div className="user-component display">
      <div className="user-header">
        <h2>{user.name}</h2>
        <div className="user-badges">
          <span className={`role-badge ${user.role}`}>
            {user.role.toUpperCase()}
          </span>
          {user.verified && <span className="verified-badge">Verified</span>}
        </div>
      </div>

      <div className="user-details">
        <div className="detail-item">
          <label>Email:</label>
          <span>{user.email}</span>
        </div>

        <div className="detail-item">
          <label>Role:</label>
          <span>{user.role}</span>
        </div>

        <div className="detail-item">
          <label>Created:</label>
          <span>{new Date(user.createdAt).toLocaleDateString()}</span>
        </div>

        <div className="detail-item">
          <label>Last Updated:</label>
          <span>{new Date(user.updatedAt).toLocaleDateString()}</span>
        </div>
      </div>

      {editable && (
        <div className="user-actions">
          <button onClick={handleEditToggle} className="edit-button">
            Edit User
          </button>
          <button onClick={handleDelete} className="delete-button">
            Delete User
          </button>
        </div>
      )}
    </div>
  );
};

UserComponent.propTypes = {
  userId: PropTypes.number.isRequired,
  onUserUpdate: PropTypes.func,
  editable: PropTypes.bool,
};

UserComponent.defaultProps = {
  onUserUpdate: null,
  editable: false,
};

export default UserComponent;
