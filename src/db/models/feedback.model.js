'use strict'

export default (sequelize, DataTypes) => {
  const Feedbacks = sequelize.define('Feedbacks', {
    id: {
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
      type: DataTypes.INTEGER
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    feedbackText: {
      type: DataTypes.STRING,
      allowNull: false
    },
    rating: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 1,
        max: 10
      }
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'feedbacks',
    schema: 'public',
    timestamps: true
  })
  Feedbacks.associate = function (model) {
    Feedbacks.belongsTo(model.User, {
      foreignKey: 'userId',
      as: 'user'
    })
  }

  return Feedbacks
}
