'use strict'

export default (sequelize, DataTypes) => {
  const CustomFavouriteGame = sequelize.define('CustomFavouriteGame', {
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
    customGameId: {
      type: DataTypes.BIGINT,
      allowNull: false
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'custom_favourite_games',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'custom_favourite_games_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      {
        name: 'index_custom_favourite_games_on_user_id',
        fields: [
          { name: 'user_id' }
        ]
      }
    ]
  })
  CustomFavouriteGame.associate = function (model) {
    CustomFavouriteGame.belongsTo(model.User, {
      foreignKey: 'userId'
    })
    CustomFavouriteGame.belongsTo(model.Game, {
      foreignKey: 'customGameId'
    })
  }

  return CustomFavouriteGame
}
