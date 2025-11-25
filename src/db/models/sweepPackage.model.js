'use strict'

export default (sequelize, DataTypes) => {
  const SweepPackage = sequelize.define('SweepPackage', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true,
      field: 'id'
    },
    goldCoin: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'gold_coin'
    },
    sweepCoin: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      field: 'sweep_coin'
    },
    adminId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'admin_id'
    },
    amountInUsd: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      field: 'amount_in_usd'
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'description'
    },
    status: {
      type: DataTypes.ENUM('active', 'inactive'),
      defaultValue: 'active',
      field: 'status'
    },
    bonusPercentage: {
      type: DataTypes.DECIMAL(5, 2),
      defaultValue: 0.0,
      field: 'bonus_percentage'
    },
    imageUrl: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'image_url'
    },
    validTill: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'valid_till'
    },
    moreDetails: {
      type: DataTypes.JSONB,
      allowNull: true,
      field: 'more_details'
    },
    productId: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'product_id'
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'sweep_package',
    schema: 'public',
    timestamps: true
  })

  //   SweepPackage.associate = models => {
  //     SweepPackage.belongsTo(models.AdminUser, {
  //       foreignKey: 'adminId'
  //     })
  //   }

  return SweepPackage
}
