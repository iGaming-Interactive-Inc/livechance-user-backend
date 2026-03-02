'use strict'

export default (sequelize, DataTypes) => {
  const CasinoTransaction = sequelize.define('CasinoTransaction', {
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
      type: DataTypes.JSONB,
      allowNull: true
    },
    eventId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionType: {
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
    currencyId: {
      allowNull: false,
      type: DataTypes.BIGINT
    },
    roundId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    roundClosed: {
      type: DataTypes.BOOLEAN,
      allowNull: true
    },
    providerExtraData: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    bonus: {
      type: DataTypes.JSONB,
      allowNull: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'casino_transactions',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'casino_transactions_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      {
        name: 'index_casino_transactions_on_transaction_id',
        fields: [
          { name: 'transaction_id' }
        ]
      },
      {
        name: 'index_casino_transactions_on_actionee_id',
        fields: [
          { name: 'actionee_id' }
        ]
      },
      {
        name: 'index_casino_transactions_on_actionee_id_and_transaction_type',
        fields: [
          { name: 'actionee_id' },
          { name: 'transaction_type' }
        ]
      },
      {
        name: 'index_casino_transactions_on_currency_id',
        fields: [
          { name: 'currency_id' }
        ]
      },
      {
        name: 'index_casino_transactions_on_game_id',
        fields: [
          { name: 'game_id' }
        ]
      },
      {
        name: 'index_casino_transactions_on_round_id',
        fields: [
          { name: 'round_id' }
        ]
      }
    ]
  })

  CasinoTransaction.associate = models => {
    CasinoTransaction.belongsTo(models.User, {
      foreignKey: 'actioneeId',
      as: 'user'
    })
    CasinoTransaction.belongsTo(models.CasinoGame, {
      foreignKey: 'gameId',
      as: 'game'
    })
  }

  return CasinoTransaction
}
