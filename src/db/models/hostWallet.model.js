'use strict'

export default (sequelize, DataTypes) => {
  const HostWallet = sequelize.define('HostWallet', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    amount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
      defaultValue: 0.0
    },
    primary: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    currencyId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    ownerId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    network: {
      type: DataTypes.STRING,
      allowNull: true
    },
    nonCashAmount: {
      type: DataTypes.DOUBLE,
      defaultValue: 0.0
    },
    walletAddress: {
      type: DataTypes.STRING,
      allowNull: true
    },
    walletId: {
      type: DataTypes.STRING,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'host_wallets',
    schema: 'public',
    timestamps: true,
    indexes: [{
      name: 'index_host_wallets_on_currency_id',
      fields: [{
        name: 'currency_id'
      }]
    },
    {
      name: 'index_host_wallets_on_owner_id',
      fields: [
        { name: 'owner_id' }
      ]
    },
    {
      name: 'host_wallets_pkey',
      unique: true,
      fields: [{
        name: 'id'
      }]
    }]
  })

  // HostWallet.associate = (models) => {
  //   HostWallet.belongsTo(models.Host, {
  //     foreignKey: 'ownerId',
  //     as: 'host'
  //   })
  //   HostWallet.belongsTo(models.Currency, {
  //     foreignKey: 'currencyId',
  //     as: 'currency'
  //   })
  //   HostWallet.hasMany(models.HostBetTransaction, {
  //     foreignKey: 'sourceWalletId',
  //     as: 'sourceTransactions'
  //   })
  //   HostWallet.hasMany(models.HostBetTransaction, {
  //     foreignKey: 'targetWalletId',
  //     as: 'targetTransactions'
  //   })
  // }

  return HostWallet
}
