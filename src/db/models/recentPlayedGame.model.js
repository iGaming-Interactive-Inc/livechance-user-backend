'use strict'

export default (sequelize, DataTypes) => {
  const RecentPlayedGame = sequelize.define('RecentPlayedGame', {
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
      allowNull: true
    },
    casinoGameId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    status: {
      type: DataTypes.BOOLEAN,
      allowNull: false
    }
    // type: {
    //   type: DataTypes.STRING,
    //   allowNull: true
    // }
  }, {
    sequelize,
    underscored: true,
    tableName: 'recent_played_games',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'recent_played_games_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      {
        name: 'index_recent_played_games_on_user_id',
        fields: [
          { name: 'user_id' }
        ]
      }
    ]
  })
  RecentPlayedGame.associate = function (model) {
    RecentPlayedGame.belongsTo(model.Game, {
      foreignKey: 'customGameId'
    })
    RecentPlayedGame.belongsTo(model.CasinoGame, {
      foreignKey: 'casinoGameId'
    })
  }

  return RecentPlayedGame
}
