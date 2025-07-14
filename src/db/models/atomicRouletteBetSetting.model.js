'use strict'
export default (sequelize, DataTypes) => {
  const AtomicRouletteBetSetting = sequelize.define('AtomicRouletteBetSetting', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    betId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    value: {
      type: DataTypes.STRING,
      allowNull: true
    },
    userId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    label: {
      type: DataTypes.STRING,
      allowNull: false
    },
    betDetails: {
      type: DataTypes.STRING,
      allowNull: false
    },
    betNumber: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    defaultBetAmount: {
      type: DataTypes.JSONB,
      allowNull: false
    },
    agreedToTnc: {
      type: DataTypes.BOOLEAN,
      allowNull: true
    },
    lobbyName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    lobbyDescription: {
      type: DataTypes.STRING,
      allowNull: true
    },
    lobbyPassword: {
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'atomic_roulette_bets_settings',
    timestamps: true,
    schema: 'public'
  })

  // AtomicRouletteBetSetting.associate = function (models) {
  //   AtomicRouletteBetSetting.belongsTo(models.User, { as: 'user', foreignKey: 'userId' })
  // }

  return AtomicRouletteBetSetting
}
