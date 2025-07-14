export default (sequelize, DataTypes) => {
  const HostBetTransaction = sequelize.define('HostBetTransaction', {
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
    sourceWalletId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    targetWalletId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    amount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: 0.0
    },
    status: {
      type: DataTypes.STRING,
      allowNull: true
    },
    comments: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    betId: {
      allowNull: true,
      type: DataTypes.BIGINT
    },
    debitTransactionId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    paymentMethod: {
      type: DataTypes.STRING,
      allowNull: true
    },
    isNonCashAmount: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    transactionId: {
      type: DataTypes.STRING,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false
    }

  }, {
    sequelize,
    underscored: true,
    tableName: 'host_bet_transactions',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'index_host_bet_transactions_on_actionee_type_and_actionee_id',
        fields: [
          { name: 'actionee_type' },
          { name: 'actionee_id' }
        ]
      },
      {
        name: 'index_host_bet_transactions_on_source_wallet_id',
        fields: [
          { name: 'source_wallet_id' }
        ]
      },
      {
        name: 'index_host_bet_transactions_on_target_wallet_id',
        fields: [
          { name: 'target_wallet_id' }
        ]
      },
      {
        name: 'index_host_bet_transactions_on_bet_id',
        fields: [
          { name: 'bet_id' }
        ]
      },
      {
        name: 'index_host_bet_transactions_on_transaction_type',
        fields: [
          { name: 'transaction_type' }
        ]
      },
      {
        name: 'index_host_bet_transactions_on_status',
        fields: [
          { name: 'status' }
        ]
      },
      {
        name: 'index_host_bet_transactions_on_game_id',
        fields: [
          { name: 'game_id' }
        ]
      },
      {
        name: 'host_bet_transactions_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      }
    ]
  })

  // HostBetTransaction.associate = models => {
  //   HostBetTransaction.belongsTo(models.Host, {
  //     foreignKey: 'actioneeId',
  //     as: 'host'
  //   })
  //   HostBetTransaction.belongsTo(models.HostWallet, {
  //     foreignKey: 'sourceWalletId',
  //     as: 'sourceWallet'
  //   })
  //   HostBetTransaction.belongsTo(models.HostWallet, {
  //     foreignKey: 'targetWalletId',
  //     as: 'targetWallet'
  //   })
  // }

  return HostBetTransaction
}
