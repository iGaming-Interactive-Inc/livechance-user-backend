'use strict'

export default (sequelize, DataTypes) => {
  const IBankrollCasinoLog = sequelize.define('IBankrollCasinoLog', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    kafkaTopic: {
      type: DataTypes.STRING,
      allowNull: true
    },
    kafkaKey: {
      type: DataTypes.STRING,
      allowNull: true
    },
    payload: {
      type: DataTypes.JSONB,
      allowNull: false
    },
    betId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    ibankrollId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    userId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    username: {
      type: DataTypes.STRING,
      allowNull: true
    },
    amount: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    payout: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    currency: {
      type: DataTypes.STRING,
      allowNull: true
    },
    betPlacedUnixTimestamp: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    gameName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    provider: {
      type: DataTypes.STRING,
      allowNull: true
    },
    type: {
      type: DataTypes.STRING,
      allowNull: true
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: true
    },
    status: {
      type: DataTypes.STRING,
      allowNull: true
    },
    edge: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    providerType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    balanceBefore: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    balanceAfter: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    whitelisted: {
      type: DataTypes.BOOLEAN,
      allowNull: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'ibankroll_casino_logs',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'index_ibankroll_casino_logs_on_user_id',
        fields: [{ name: 'user_id' }]
      },
      {
        name: 'index_ibankroll_casino_logs_on_bet_id',
        fields: [{ name: 'bet_id' }]
      },
      {
        name: 'index_ibankroll_casino_logs_on_status',
        fields: [{ name: 'status' }]
      },
      {
        name: 'index_ibankroll_casino_logs_on_type',
        fields: [{ name: 'type' }]
      },
      {
        name: 'index_ibankroll_casino_logs_on_provider',
        fields: [{ name: 'provider' }]
      },
      {
        name: 'index_ibankroll_casino_logs_on_currency',
        fields: [{ name: 'currency' }]
      },
      {
        name: 'index_ibankroll_casino_logs_on_created_at',
        fields: [{ name: 'created_at' }]
      }
    ]
  })

  return IBankrollCasinoLog
}
