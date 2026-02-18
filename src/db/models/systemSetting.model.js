'use strict'

export default (sequelize, DataTypes) => {
  const SystemSettings = sequelize.define('SystemSettings', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    isShutdown: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    siteName: {
      type: DataTypes.STRING,
      allowNull: false
    },
    appUrl: {
      type: DataTypes.STRING,
      allowNull: false
    },
    reason: {
      type: DataTypes.STRING,
      allowNull: true
    },
    payoutReleaseMethod: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'MANUAL'
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'system_settings',
    timestamps: true,
    schema: 'public'
  }
  )

  return SystemSettings
}
