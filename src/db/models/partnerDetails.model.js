'use strict'

export default (sequelize, DataTypes) => {
  const PartnerDetails = sequelize.define('PartnerDetails', {
    id: {
      allowNull: false,
      autoIncrement: true,
      primaryKey: true,
      type: DataTypes.INTEGER
    },
    firstName: {
      type: DataTypes.STRING,
      allowNull: false
    },
    lastName: {
      type: DataTypes.STRING,
      allowNull: false
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true
      }
    },
    companyName: {
      type: DataTypes.STRING,
      allowNull: false
    },
    comment: {
      type: DataTypes.STRING,
      allowNull: false
    },
    partnerType: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        isIn: [['affiliate', 'investor']]
      }
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'partner_details',
    schema: 'public',
    timestamps: true
  })

  return PartnerDetails
}
