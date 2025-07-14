'use strict'
// HostWalletTransaction
export default (sequelize, DataTypes) => {
  const HostWalletTransaction = sequelize.define('HostWalletTransaction', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    transactionId: {
      type: DataTypes.STRING,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false
    },
    sourceWalletId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    targetWalletId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    hostId: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true
    },
    debitTransactionId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    status: {
      type: DataTypes.STRING,
      allowNull: true
    },
    meetingId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    tipHouseEdge: {
      type: DataTypes.DOUBLE,
      allowNull: true
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: true
    }

  }, {
    sequelize,
    underscored: true,
    tableName: 'host_wallet_transactions',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'host_wallet_transaction_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      // {
      //   name: 'index_host_wallet_transaction_on_host_id',
      //   fields: [
      //     { name: 'host_id' }
      //   ]
      // },
      {
        name: 'index_host_wallet_transaction_on_user_id',
        fields: [
          { name: 'user_id' }
        ]
      }
    ]
  })

  // HostWalletTransaction.associate = (models) => {
  //   HostWalletTransaction.belongsTo(models.Host, { foreignKey: 'hostId', as: 'host' })
  //   HostWalletTransaction.belongsTo(models.User, { foreignKey: 'userId', as: 'user' })
  // }

  return HostWalletTransaction
}
