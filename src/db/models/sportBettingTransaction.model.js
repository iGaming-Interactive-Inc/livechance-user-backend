'use strict'

export default (sequelize, DataTypes) => {
  const SportBettingTransaction = sequelize.define('SportBettingTransaction', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    actioneeId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    actioneeType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    gameId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    extraData: {
      type: DataTypes.STRING,
      allowNull: true
    },
    eventId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionId: {
      type: DataTypes.STRING,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false
    },
    actionType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    time: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    amount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: 0.0
    },
    transactionType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    currencyId: {
      allowNull: false,
      type: DataTypes.BIGINT
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'sport_betting_transactions',
    schema: 'public',
    timestamps: true
  })

  SportBettingTransaction.associate = models => {
    SportBettingTransaction.belongsTo(models.User, {
      foreignKey: 'actioneeId',
      as: 'user'
    })
  }

  return SportBettingTransaction
}
