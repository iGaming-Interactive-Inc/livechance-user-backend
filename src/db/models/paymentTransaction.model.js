'use strict'
export default (sequelize, DataTypes) => {
  const PaymentTransaction = sequelize.define('PaymentTransaction', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    actioneeType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    actioneeId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    actioneeIp: {
      type: DataTypes.STRING,
      allowNull: true
    },
    amount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: 0.0
    },
    convertedAmount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: 0.0
    },
    sourceWalletId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    targetWalletId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    status: {
      type: DataTypes.STRING,
      allowNull: true
    },
    paymentMethod: {
      type: DataTypes.STRING,
      allowNull: true
    },
    paymentGateway: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionId: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4
    },
    transactionType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionDateTime: {
      type: DataTypes.STRING,
      allowNull: true
    },
    currencyId: {
      allowNull: false,
      type: DataTypes.BIGINT
    },
    isSuccess: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    accountType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    accountNum: {
      type: DataTypes.STRING,
      allowNull: true
    },
    moreDetails: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    paymentGatewayTxnId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    comments: {
      type: DataTypes.STRING,
      allowNull: true
    },
    primaryWalletId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    chargeCurrency: {
      type: DataTypes.STRING,
      allowNull: true
    },
    receivedCurrency: {
      type: DataTypes.STRING,
      allowNull: true
    },
    chargedAmount: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    receivedAmount: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    network: {
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'payment_transactions',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'index_payment_transactions_on_actionee_type_and_actionee_id',
        fields: [
          { name: 'actionee_type' },
          { name: 'actionee_id' }
        ]
      },
      {
        name: 'index_payment_transactions_on_source_wallet_id',
        fields: [
          { name: 'source_wallet_id' }
        ]
      },
      {
        name: 'index_payment_transactions_on_target_wallet_id',
        fields: [
          { name: 'target_wallet_id' }
        ]
      },
      {
        name: 'index_payment_transactions_on_transaction_type',
        fields: [
          { name: 'transaction_type' }
        ]
      },
      {
        name: 'index_payment_transactions_on_status',
        fields: [
          { name: 'status' }
        ]
      },
      {
        name: 'index_payment_transactions_on_payment_gateway',
        fields: [
          { name: 'payment_gateway' }
        ]
      },
      {
        name: 'index_payment_transactions_on_actionee_id_and_transaction_type',
        fields: [
          { name: 'actionee_id' },
          { name: 'transaction_type' }
        ]
      },
      {
        name: 'payment_transactions_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      }
    ]
  })

  PaymentTransaction.associate = models => {
    PaymentTransaction.belongsTo(models.User, {
      foreignKey: 'actioneeId'
    })
    PaymentTransaction.belongsTo(models.Wallet, {
      foreignKey: 'sourceWalletId',
      as: 'sourceWallet'
    })
    PaymentTransaction.belongsTo(models.Wallet, {
      foreignKey: 'targetWalletId',
      as: 'targetWallet'
    })
    PaymentTransaction.belongsTo(models.Wallet, {
      foreignKey: 'primaryWalletId',
      as: 'primaryWallet'
    })
  }

  return PaymentTransaction
}
