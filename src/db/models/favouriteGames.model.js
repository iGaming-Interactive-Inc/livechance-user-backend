'use strict'

export default (sequelize, DataTypes) => {
  const FavouriteGame = sequelize.define('FavouriteGame', {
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
    gameId: {
      type: DataTypes.BIGINT,
      allowNull: false
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'favourite_games',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'favourite_games_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      {
        name: 'index_favourite_games_on_user_id',
        fields: [
          { name: 'user_id' }
        ]
      },
      {
        name: 'index_favourite_games_on_user_id_and_game_id',
        unique: true,
        fields: [
          { name: 'user_id' },
          { name: 'game_id' }
        ]
      }
    ]
  })
  FavouriteGame.associate = function (model) {
    FavouriteGame.belongsTo(model.User, {
      foreignKey: 'userId'
    })
    FavouriteGame.belongsTo(model.CasinoGame, {
      foreignKey: 'gameId'
    })
  }

  return FavouriteGame
}
