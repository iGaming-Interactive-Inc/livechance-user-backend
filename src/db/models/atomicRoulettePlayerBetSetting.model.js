'use strict'

export default (sequelize, DataTypes) => {
  const AtomicRoulettePlayerBetSetting = sequelize.define('AtomicRoulettePlayerBetSetting', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    maxSpins: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    defaultBet: {
      type: DataTypes.JSONB,
      allowNull: true
    },
   defaultBetAmount: {
      type: DataTypes.JSONB,
      allowNull: false
    },
  }, {
    sequelize,
    underscored: true,
    tableName: 'atomic_roulette_player_bet_settings',
    timestamps: true,
    schema: 'public'
  })

  AtomicRoulettePlayerBetSetting.associate = function (models) {
    AtomicRoulettePlayerBetSetting.belongsTo(models.User, {
      as: 'user',
      foreignKey: 'userId'
    })
  }

  return AtomicRoulettePlayerBetSetting
}
