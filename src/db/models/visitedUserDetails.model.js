export default (sequelize, DataTypes) => {
  const VisitedUserDetails = sequelize.define('VisitedUserDetails', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true
    },
    promoCode: {
      type: DataTypes.STRING,
      allowNull: true
    },
    status: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'visited_user_details',
    schema: 'public',
    timestamps: true
  })

  return VisitedUserDetails
}
